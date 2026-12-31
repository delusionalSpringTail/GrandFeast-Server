import { serializeBooking } from "../bookings/bookings.service.js";

/**
 * Challenge 3: dashboard numbers come from real MongoDB aggregation
 * pipelines ($match/$group/$lookup/$facet/$sort) — no frontend math.
 * Pipeline builders are exported so tests can assert the stages.
 */

const monthExpr = (field) => ({
  $dateToString: { format: "%Y-%m", date: { $ifNull: [`$${field}`, "$createdAt"] } },
});

export const userCountsPipeline = () => [
  {
    $facet: {
      customers: [{ $match: { role: { $nin: ["admin", "manager"] } } }, { $count: "count" }],
      managers: [{ $match: { role: "manager" } }, { $count: "count" }],
      admins: [{ $match: { role: "admin" } }, { $count: "count" }],
      pendingManagerRequests: [
        { $match: { managerRequest: true, role: { $nin: ["admin", "manager"] } } },
        { $count: "count" },
      ],
    },
  },
];

export const packageCountsPipeline = (match = {}) => [
  { $match: { isDeleted: { $ne: true }, ...match } },
  {
    $facet: {
      total: [{ $count: "count" }],
      visible: [{ $match: { visible: true } }, { $count: "count" }],
      hidden: [{ $match: { visible: { $ne: true } } }, { $count: "count" }],
    },
  },
];

export function bookingAnalyticsPipeline(match = {}) {
  return [
    { $match: match },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              bookings: { $sum: 1 },
              completedEvents: {
                $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] },
              },
              pendingRequests: {
                $sum: { $cond: [{ $eq: ["$status", "Pending"] }, 1, 0] },
              },
              confirmedBookings: {
                $sum: {
                  $cond: [
                    { $in: ["$status", ["Confirmed", "Preparation", "In Progress"]] },
                    1,
                    0,
                  ],
                },
              },
              flagged: { $sum: { $cond: ["$flagged", 1, 0] } },
            },
          },
        ],
        statusDistribution: [
          { $group: { _id: "$status", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $project: { _id: 0, status: "$_id", count: 1 } },
        ],
        awaitingPayment: [
          {
            $match: {
              status: "Completed",
              paymentStatus: { $ne: "Paid" },
            },
          },
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              amount: { $sum: "$totalAmount" },
            },
          },
        ],
        monthlyBookings: [
          { $group: { _id: monthExpr("createdAt"), bookings: { $sum: 1 } } },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, month: "$_id", bookings: 1 } },
        ],
        bookingsPerManager: [
          {
            $group: {
              _id: "$managerId",
              bookings: { $sum: 1 },
              completedEvents: {
                $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] },
              },
            },
          },
          { $sort: { bookings: -1 } },
          { $limit: 10 },
          {
            $lookup: {
              from: "user",
              let: { managerId: "$_id" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $eq: [
                        "$_id",
                        {
                          $convert: {
                            input: "$$managerId",
                            to: "objectId",
                            onError: null,
                            onNull: null,
                          },
                        },
                      ],
                    },
                  },
                },
                { $project: { name: 1, email: 1, businessName: 1, image: 1 } },
              ],
              as: "manager",
            },
          },
          {
            $project: {
              _id: 0,
              managerId: "$_id",
              bookings: 1,
              completedEvents: 1,
              managerName: { $ifNull: [{ $arrayElemAt: ["$manager.businessName", 0] }, { $arrayElemAt: ["$manager.name", 0] }] },
              managerEmail: { $arrayElemAt: ["$manager.email", 0] },
            },
          },
        ],
        popularPackages: [
          {
            $group: {
              _id: "$packageId",
              bookings: { $sum: 1 },
              packageName: { $first: "$snapshot.packageName" },
              revenueBooked: { $sum: "$totalAmount" },
            },
          },
          { $sort: { bookings: -1 } },
          { $limit: 8 },
          {
            $project: {
              _id: 0,
              packageId: "$_id",
              packageName: 1,
              bookings: 1,
              revenueBooked: 1,
            },
          },
        ],
      },
    },
  ];
}

export function paymentAnalyticsPipeline(match = {}) {
  return [
    { $match: { status: "Paid", ...match } },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              revenueReceived: { $sum: "$amount" },
              successfulTransactions: { $sum: 1 },
            },
          },
        ],
        monthlyRevenue: [
          { $group: { _id: monthExpr("paidAt"), revenue: { $sum: "$amount" } } },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, month: "$_id", revenue: 1 } },
        ],
      },
    },
  ];
}

const firstCount = (facet, key) => facet?.[key]?.[0]?.count ?? 0;

/** Merge monthly revenue + booking facets into chart-ready rows. */
export function mergeMonthly(monthlyRevenue = [], monthlyBookings = []) {
  const byMonth = new Map();
  for (const r of monthlyRevenue) {
    byMonth.set(r.month, { month: r.month, revenue: r.revenue ?? 0, bookings: 0 });
  }
  for (const b of monthlyBookings) {
    const row = byMonth.get(b.month) ?? { month: b.month, revenue: 0, bookings: 0 };
    row.bookings = b.bookings ?? 0;
    byMonth.set(b.month, row);
  }
  return [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-12);
}

function shapeBookingFacet(facet = {}) {
  const totals = facet.totals?.[0] ?? {};
  const awaiting = facet.awaitingPayment?.[0] ?? {};
  return {
    bookings: totals.bookings ?? 0,
    completedEvents: totals.completedEvents ?? 0,
    pendingRequests: totals.pendingRequests ?? 0,
    confirmedBookings: totals.confirmedBookings ?? 0,
    flaggedBookings: totals.flagged ?? 0,
    statusDistribution: facet.statusDistribution ?? [],
    awaitingPayment: { count: awaiting.count ?? 0, amount: awaiting.amount ?? 0 },
    bookingsPerManager: facet.bookingsPerManager ?? [],
    popularPackages: facet.popularPackages ?? [],
    monthlyBookings: facet.monthlyBookings ?? [],
  };
}

function shapePaymentFacet(facet = {}) {
  const totals = facet.totals?.[0] ?? {};
  return {
    revenueReceived: totals.revenueReceived ?? 0,
    successfulTransactions: totals.successfulTransactions ?? 0,
    monthlyRevenue: facet.monthlyRevenue ?? [],
  };
}

const aggregateOne = async (collection, pipeline) =>
  (await collection.aggregate(pipeline).toArray())[0] ?? {};

export async function adminAnalytics(collections) {
  const [users, packages, bookings, payments] = await Promise.all([
    aggregateOne(collections.users, userCountsPipeline()),
    aggregateOne(collections.services, packageCountsPipeline()),
    aggregateOne(collections.bookings, bookingAnalyticsPipeline()),
    aggregateOne(collections.payments, paymentAnalyticsPipeline()),
  ]);
  const b = shapeBookingFacet(bookings);
  const p = shapePaymentFacet(payments);
  return {
    totalCustomers: firstCount(users, "customers"),
    totalManagers: firstCount(users, "managers"),
    totalAdmins: firstCount(users, "admins"),
    pendingManagerRequests: firstCount(users, "pendingManagerRequests"),
    totalPackages: firstCount(packages, "total"),
    visiblePackages: firstCount(packages, "visible"),
    hiddenPackages: firstCount(packages, "hidden"),
    totalBookings: b.bookings,
    completedEvents: b.completedEvents,
    pendingRequests: b.pendingRequests,
    confirmedBookings: b.confirmedBookings,
    flaggedBookings: b.flaggedBookings,
    revenueReceived: p.revenueReceived,
    successfulTransactions: p.successfulTransactions,
    awaitingPayment: b.awaitingPayment,
    bookingStatusDistribution: b.statusDistribution,
    bookingsPerManager: b.bookingsPerManager,
    popularPackages: b.popularPackages,
    monthlyTrend: mergeMonthly(p.monthlyRevenue, b.monthlyBookings),
  };
}

export async function managerAnalytics(collections, manager) {
  const managerId = manager._id.toString();
  const [packages, bookings, payments] = await Promise.all([
    aggregateOne(collections.services, packageCountsPipeline({ managerId })),
    aggregateOne(collections.bookings, bookingAnalyticsPipeline({ managerId })),
    aggregateOne(collections.payments, paymentAnalyticsPipeline({ managerId })),
  ]);
  const b = shapeBookingFacet(bookings);
  const p = shapePaymentFacet(payments);
  return {
    totalPackages: firstCount(packages, "total"),
    visiblePackages: firstCount(packages, "visible"),
    bookingRequests: b.pendingRequests,
    totalBookings: b.bookings,
    confirmedBookings: b.confirmedBookings,
    completedEvents: b.completedEvents,
    revenueReceived: p.revenueReceived,
    successfulTransactions: p.successfulTransactions,
    awaitingPayment: b.awaitingPayment,
    bookingStatusDistribution: b.statusDistribution,
    popularPackages: b.popularPackages,
    monthlyTrend: mergeMonthly(p.monthlyRevenue, b.monthlyBookings),
  };
}

export async function customerAnalytics(collections, customer) {
  const customerId = customer._id.toString();
  const [bookings, payments, recent] = await Promise.all([
    aggregateOne(collections.bookings, bookingAnalyticsPipeline({ customerId })),
    aggregateOne(collections.payments, paymentAnalyticsPipeline({ customerId })),
    collections.bookings
      .find({ customerId })
      .sort({ createdAt: -1 })
      .limit(5)
      .toArray(),
  ]);
  const b = shapeBookingFacet(bookings);
  const p = shapePaymentFacet(payments);
  return {
    totalBookings: b.bookings,
    pendingRequests: b.pendingRequests,
    confirmedBookings: b.confirmedBookings,
    completedEvents: b.completedEvents,
    totalAmountPaid: p.revenueReceived,
    successfulTransactions: p.successfulTransactions,
    awaitingPayment: b.awaitingPayment,
    bookingStatusDistribution: b.statusDistribution,
    monthlyTrend: mergeMonthly(p.monthlyRevenue, b.monthlyBookings),
    recentBookings: recent.map(serializeBooking),
  };
}
