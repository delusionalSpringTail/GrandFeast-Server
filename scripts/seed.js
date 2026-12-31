import { randomUUID } from "node:crypto";
import { ensureIndexes, getCollections, getMongoClient } from "../src/config/db.js";

/**
 * Idempotent starter seed — safe to re-run:
 * - upserts starter categories by name
 * - inserts sample packages ONLY if the services collection is empty
 * - never touches users/bookings/payments, never wipes anything
 * Packages need an owner: set SEED_MANAGER_EMAIL to an existing manager
 * account, or promote a user to manager first. Run manually: npm run seed
 */
const CATEGORIES = [
  { name: "Wedding", description: "Grand wedding feasts and receptions", icon: "heart" },
  { name: "Corporate", description: "Office lunches, conferences, and company events", icon: "briefcase" },
  { name: "Birthday", description: "Birthday parties for every age", icon: "cake" },
  { name: "Outdoor", description: "Picnics, garden parties, and open-air events", icon: "tree-palm" },
  { name: "Family Gathering", description: "Family reunions and home celebrations", icon: "users" },
  { name: "Religious", description: "Milad, iftar, and religious occasions", icon: "moon-star" },
];

const item = (name, category, description, dietaryTag) => ({
  id: randomUUID(),
  name,
  category,
  description,
  ...(dietaryTag ? { dietaryTag } : {}),
});

const PACKAGES = [
  {
    name: "Royal Wedding Feast",
    category: "Wedding",
    description: "A grand wedding spread with kacchi biryani, kebabs, and traditional sweets.",
    pricePerGuest: 1250,
    minGuests: 100,
    maxGuests: 1000,
    featured: true,
    dietaryTags: ["Halal"],
    menuItems: [
      item("Chicken Tikka Kebab", "Starter", "Char-grilled spiced chicken", "Halal"),
      item("Mutton Kacchi Biryani", "Main", "Slow-cooked mutton layered with fragrant rice", "Halal"),
      item("Borhani", "Drink", "Traditional spiced yogurt drink"),
      item("Firni", "Dessert", "Classic rice pudding with pistachio"),
    ],
  },
  {
    name: "Corporate Lunch Box",
    category: "Corporate",
    description: "Neat, office-friendly lunch packages for teams and conferences.",
    pricePerGuest: 450,
    minGuests: 20,
    maxGuests: 300,
    featured: true,
    dietaryTags: ["Halal", "Vegetarian options"],
    menuItems: [
      item("Garden Salad", "Starter", "Fresh seasonal vegetables", "Vegetarian"),
      item("Chicken Biryani", "Main", "Office-favourite chicken biryani", "Halal"),
      item("Soft Drink", "Drink", "Chilled canned soft drink"),
    ],
  },
  {
    name: "Birthday Party Special",
    category: "Birthday",
    description: "Fun, colourful party food kids and adults both love.",
    pricePerGuest: 650,
    minGuests: 30,
    maxGuests: 250,
    featured: false,
    dietaryTags: ["Halal"],
    menuItems: [
      item("Chicken Wings", "Starter", "Sticky glazed wings", "Halal"),
      item("Fried Rice & Chicken Curry", "Main", "Party-style fried rice with chicken curry", "Halal"),
      item("Chocolate Cake Slice", "Dessert", "Rich chocolate cake"),
      item("Orange Juice", "Drink", "Fresh orange juice"),
    ],
  },
  {
    name: "Family Gathering Platter",
    category: "Family Gathering",
    description: "Comforting home-style dishes for family get-togethers.",
    pricePerGuest: 550,
    minGuests: 25,
    maxGuests: 200,
    featured: false,
    dietaryTags: ["Halal"],
    menuItems: [
      item("Beguni", "Starter", "Crispy fried eggplant", "Vegetarian"),
      item("Beef Rezala & Polao", "Main", "Rich beef rezala with fragrant polao", "Halal"),
      item("Sweet Yogurt", "Dessert", "Traditional mishti doi"),
    ],
  },
];

async function main() {
  await ensureIndexes();
  const collections = await getCollections();

  const categoryIds = new Map();
  for (const category of CATEGORIES) {
    const result = await collections.categories.findOneAndUpdate(
      { name: category.name },
      {
        $setOnInsert: { ...category, createdAt: new Date() },
        $set: { updatedAt: new Date() },
      },
      { upsert: true, returnDocument: "after" },
    );
    const doc = result?.value ?? result;
    categoryIds.set(category.name, doc._id.toString());
  }
  console.log(`Categories ready: ${CATEGORIES.length}`);

  const existingPackages = await collections.services.countDocuments({});
  if (existingPackages > 0) {
    console.log(`Packages already exist (${existingPackages}); skipping package seed.`);
    return;
  }

  const manager = process.env.SEED_MANAGER_EMAIL
    ? await collections.users.findOne({ email: process.env.SEED_MANAGER_EMAIL })
    : await collections.users.findOne({ role: "manager" });
  if (!manager) {
    console.error(
      "No manager account found. Promote a user to manager first, or set SEED_MANAGER_EMAIL to an existing manager, then re-run npm run seed.",
    );
    process.exitCode = 1;
    return;
  }

  const now = new Date();
  await collections.services.insertMany(
    PACKAGES.map(({ category, ...pkg }) => ({
      ...pkg,
      categoryId: categoryIds.get(category),
      managerId: manager._id.toString(),
      visible: true,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    })),
  );
  console.log(`Seeded ${PACKAGES.length} sample packages for manager ${manager.email}.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    const client = await getMongoClient().catch(() => null);
    await client?.close().catch(() => {});
  });
