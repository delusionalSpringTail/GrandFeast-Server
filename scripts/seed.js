import { randomUUID } from "node:crypto";
import { ensureIndexes, getCollections, getMongoClient } from "../src/config/db.js";

/**
 * Idempotent lively seed — safe to re-run:
 * - upserts categories by name (updates description/icon/image)
 * - upserts packages by name (updates fields, never deletes)
 * - never wipes users/bookings/payments
 * Package owner: SEED_MANAGER_EMAIL user if set, else first role=manager
 * user, else a clearly-labelled demo manager profile document (no auth
 * account/password) so packages always have an owner. Run: npm run seed
 */
const img = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

const CATEGORIES = [
  { name: "Wedding", description: "Grand wedding feasts, walima, and receptions with full-service presentation", icon: "Heart", imageUrl: img("1511795409834-ef04bbd61622") },
  { name: "Corporate", description: "Office lunches, conferences, trainings, and company celebrations", icon: "Briefcase", imageUrl: img("1546069901-ba9599a7e63c") },
  { name: "Birthday", description: "Colourful birthday parties for kids and grown-ups alike", icon: "CakeSlice", imageUrl: img("1530103862676-de8c9debad1d") },
  { name: "Outdoor", description: "Picnics, garden parties, rooftop evenings, and open-air events", icon: "Leaf", imageUrl: img("1414235077428-338989a2e8c0") },
  { name: "Family Gathering", description: "Family reunions, home celebrations, and comforting shared platters", icon: "UtensilsCrossed", imageUrl: img("1504674900247-0877df9cc836") },
  { name: "Religious", description: "Milad, iftar, and religious occasions prepared with care", icon: "Sparkles", imageUrl: img("1555939594-58d7cb561ad1") },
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
    description: "Our signature wedding spread — mutton kacchi biryani, kebabs, borhani, and traditional sweets, served with full presentation for your big day.",
    pricePerGuest: 1450,
    minGuests: 100,
    maxGuests: 1500,
    featured: true,
    imageUrl: img("1511795409834-ef04bbd61622"),
    dietaryTags: ["Halal"],
    menuItems: [
      item("Chicken Tikka Kebab", "Starter", "Char-grilled spiced chicken with mint chutney", "Halal"),
      item("Shami Kebab", "Starter", "Crisp beef and lentil patties", "Halal"),
      item("Mutton Kacchi Biryani", "Main", "Slow-cooked mutton layered with fragrant basmati, potato, and saffron", "Halal"),
      item("Chicken Roast", "Main", "Classic Bangladeshi wedding chicken roast", "Halal"),
      item("Borhani", "Drink", "Traditional spiced yogurt drink"),
      item("Firni & Mishti", "Dessert", "Rice pudding with pistachio and assorted sweets"),
    ],
  },
  {
    name: "Grand Walima Banquet",
    category: "Wedding",
    description: "An elegant walima banquet with polao, rezala, and a live dessert corner for large receptions.",
    pricePerGuest: 1850,
    minGuests: 200,
    maxGuests: 2000,
    featured: true,
    imageUrl: img("1555244162-803834f70033"),
    dietaryTags: ["Halal"],
    menuItems: [
      item("Fish Finger & Tartar", "Starter", "Golden crumbed fish with house tartar", "Halal"),
      item("Beef Rezala", "Main", "Rich, aromatic beef curry in wedding style", "Halal"),
      item("Morog Polao", "Main", "Fragrant polao with whole-spiced chicken", "Halal"),
      item("Mixed Vegetable & Dal", "Side", "Seasonal vegetables with ghee dal", "Vegetarian"),
      item("Sweet Yogurt", "Dessert", "Traditional mishti doi in clay pots"),
      item("Kashmiri Tea", "Drink", "Pink tea with crushed nuts"),
    ],
  },
  {
    name: "Corporate Lunch Box",
    category: "Corporate",
    description: "Neat, office-friendly lunch boxes for teams, trainings, and conferences — delivered hot and on time.",
    pricePerGuest: 450,
    minGuests: 20,
    maxGuests: 500,
    featured: true,
    imageUrl: img("1546069901-ba9599a7e63c"),
    dietaryTags: ["Halal", "Vegetarian options"],
    menuItems: [
      item("Garden Salad", "Starter", "Fresh seasonal vegetables with lemon dressing", "Vegetarian"),
      item("Chicken Biryani", "Main", "Office-favourite chicken biryani with egg", "Halal"),
      item("Vegetable Khichuri", "Main", "Vegetarian alternative with begun bhaja", "Vegetarian"),
      item("Soft Drink", "Drink", "Chilled canned soft drink"),
      item("Seasonal Fruit Cup", "Dessert", "Fresh-cut seasonal fruit"),
    ],
  },
  {
    name: "Executive Conference Buffet",
    category: "Corporate",
    description: "A polished buffet for conferences and corporate events, with continental and local favourites.",
    pricePerGuest: 950,
    minGuests: 50,
    maxGuests: 800,
    featured: false,
    imageUrl: img("1473093295043-cdd812d0e601"),
    dietaryTags: ["Halal", "Vegetarian options"],
    menuItems: [
      item("Cream of Mushroom Soup", "Starter", "Velvety mushroom soup with garlic bread", "Vegetarian"),
      item("Grilled Chicken Steak", "Main", "Herb-grilled chicken with pepper sauce", "Halal"),
      item("Pasta Alfredo", "Main", "Creamy white-sauce pasta", "Vegetarian"),
      item("Butter Rice & Vegetables", "Side", "Buttered rice with sautéed vegetables"),
      item("Fresh Lemonade", "Drink", "House lemonade with mint"),
      item("Chocolate Mousse", "Dessert", "Light chocolate mousse cups"),
    ],
  },
  {
    name: "Birthday Party Special",
    category: "Birthday",
    description: "Fun, colourful party food kids and adults both love — wings, fried rice, cake, and juice.",
    pricePerGuest: 650,
    minGuests: 30,
    maxGuests: 300,
    featured: true,
    imageUrl: img("1530103862676-de8c9debad1d"),
    dietaryTags: ["Halal"],
    menuItems: [
      item("Sticky Chicken Wings", "Starter", "Glazed wings with a gentle kick", "Halal"),
      item("Mini Samosa", "Starter", "Crisp vegetable samosas", "Vegetarian"),
      item("Fried Rice & Chicken Curry", "Main", "Party-style fried rice with chicken curry", "Halal"),
      item("Chocolate Cake Slice", "Dessert", "Rich chocolate cake"),
      item("Orange Juice", "Drink", "Fresh orange juice"),
    ],
  },
  {
    name: "Kids Carnival Feast",
    category: "Birthday",
    description: "A playful spread for young guests — sliders, nuggets, fries, and sweet treats.",
    pricePerGuest: 550,
    minGuests: 25,
    maxGuests: 200,
    featured: false,
    imageUrl: img("1563379091339-03b21ab4a4f8"),
    dietaryTags: ["Halal"],
    menuItems: [
      item("Chicken Nuggets", "Starter", "Golden nuggets with ketchup", "Halal"),
      item("Mini Chicken Sliders", "Main", "Soft buns with grilled chicken patties", "Halal"),
      item("French Fries", "Side", "Crispy seasoned fries", "Vegetarian"),
      item("Cupcake Duo", "Dessert", "Vanilla and chocolate cupcakes"),
      item("Mango Juice Box", "Drink", "Kid-friendly mango juice"),
    ],
  },
  {
    name: "Rooftop BBQ Evening",
    category: "Outdoor",
    description: "Smoky kebabs and grills under the open sky — perfect for rooftop and garden evenings.",
    pricePerGuest: 1150,
    minGuests: 40,
    maxGuests: 400,
    featured: false,
    imageUrl: img("1555939594-58d7cb561ad1"),
    dietaryTags: ["Halal"],
    menuItems: [
      item("Chicken Hariyali Kebab", "Starter", "Green-herb marinated grilled chicken", "Halal"),
      item("Beef Seekh Kebab", "Starter", "Hand-minced spiced beef skewers", "Halal"),
      item("Grilled Whole Fish", "Main", "Char-grilled fish with lemon butter", "Halal"),
      item("Butter Naan & Salad", "Side", "Fresh naan with kachumber salad"),
      item("Mint Lemon Cooler", "Drink", "Refreshing mint and lemon cooler"),
      item("Kulfi Falooda", "Dessert", "Traditional kulfi with falooda"),
    ],
  },
  {
    name: "Family Gathering Platter",
    category: "Family Gathering",
    description: "Comforting home-style dishes for family get-togethers, served family-style.",
    pricePerGuest: 550,
    minGuests: 25,
    maxGuests: 250,
    featured: false,
    imageUrl: img("1504674900247-0877df9cc836"),
    dietaryTags: ["Halal"],
    menuItems: [
      item("Beguni & Peyaju", "Starter", "Crispy fried eggplant and onion fritters", "Vegetarian"),
      item("Beef Rezala & Polao", "Main", "Rich beef rezala with fragrant polao", "Halal"),
      item("Rui Fish Curry", "Main", "Home-style rui fish curry", "Halal"),
      item("Mixed Dal", "Side", "Comforting lentil dal", "Vegetarian"),
      item("Sweet Yogurt", "Dessert", "Traditional mishti doi"),
    ],
  },
  {
    name: "Iftar & Milad Special",
    category: "Religious",
    description: "Respectfully prepared iftar and milad packages with dates, fritters, and wholesome mains.",
    pricePerGuest: 480,
    minGuests: 50,
    maxGuests: 1000,
    featured: false,
    imageUrl: img("1544787219-7f47ccb76574"),
    dietaryTags: ["Halal", "Vegetarian options"],
    menuItems: [
      item("Dates & Seasonal Fruit", "Starter", "Premium dates with fresh fruit"),
      item("Peyaju, Beguni & Alur Chop", "Starter", "Classic iftar fritter trio", "Vegetarian"),
      item("Chicken Biryani", "Main", "Fragrant chicken biryani", "Halal"),
      item("Haleem", "Side", "Slow-cooked wheat and meat haleem", "Halal"),
      item("Rooh Afza Sharbat", "Drink", "Chilled rose sharbat"),
      item("Jilapi", "Dessert", "Crisp syrup-soaked jilapi"),
    ],
  },
  {
    name: "Garden Picnic Basket",
    category: "Outdoor",
    description: "Light, fresh picnic catering for parks, campuses, and daytime outings.",
    pricePerGuest: 520,
    minGuests: 30,
    maxGuests: 350,
    featured: false,
    imageUrl: img("1414235077428-338989a2e8c0"),
    dietaryTags: ["Halal", "Vegetarian options"],
    menuItems: [
      item("Chicken Sandwich Triangles", "Starter", "Soft sandwiches with herbed chicken", "Halal"),
      item("Vegetable Pasta Salad", "Starter", "Chilled pasta with garden vegetables", "Vegetarian"),
      item("Grilled Chicken & Rice Bowl", "Main", "Grilled chicken over seasoned rice", "Halal"),
      item("Watermelon & Fruit Platter", "Dessert", "Fresh seasonal fruit"),
      item("Iced Tea", "Drink", "Chilled lemon iced tea"),
    ],
  },
];

async function resolveManager(collections) {
  if (process.env.SEED_MANAGER_EMAIL) {
    const byEmail = await collections.users.findOne({ email: process.env.SEED_MANAGER_EMAIL });
    if (byEmail) return { manager: byEmail, path: `SEED_MANAGER_EMAIL (${byEmail.email})` };
    console.log("SEED_MANAGER_EMAIL user not found; falling back to first manager/demo profile.");
  }
  const existing = await collections.users.findOne({ role: "manager" });
  if (existing) return { manager: existing, path: `existing manager (${existing.email})` };

  const now = new Date();
  const demo = await collections.users.findOneAndUpdate(
    { email: "demo-manager@grandfeast.example" },
    {
      $setOnInsert: {
        name: "GrandFeast Kitchen",
        email: "demo-manager@grandfeast.example",
        emailVerified: false,
        image: null,
        role: "manager",
        phone: "+880 1XXX-XXXXXX",
        managerRequest: false,
        isBlocked: false,
        isActive: true,
        businessName: "GrandFeast Kitchen",
        businessDescription: "GrandFeast's in-house catering kitchen serving Dhaka and beyond.",
        businessAddress: "Dhaka, Bangladesh",
        businessPhone: "+880 1XXX-XXXXXX",
        businessEmail: "hello@grandfeast.example",
        createdAt: now,
      },
      $set: { updatedAt: now },
    },
    { upsert: true, returnDocument: "after" },
  );
  const doc = demo?.value ?? demo;
  return { manager: doc, path: `demo manager profile (${doc.email})` };
}

async function main() {
  await ensureIndexes();
  const collections = await getCollections();
  const now = new Date();

  const categoryIds = new Map();
  let categoriesUpserted = 0;
  for (const category of CATEGORIES) {
    const result = await collections.categories.findOneAndUpdate(
      { name: category.name },
      {
        $set: { ...category, updatedAt: now },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true, returnDocument: "after" },
    );
    const doc = result?.value ?? result;
    categoryIds.set(category.name, doc._id.toString());
    categoriesUpserted += 1;
  }
  console.log(`Categories upserted: ${categoriesUpserted}`);

  const { manager, path } = await resolveManager(collections);
  console.log(`Package owner: ${path}`);

  let inserted = 0;
  let updated = 0;
  for (const { category, ...pkg } of PACKAGES) {
    const result = await collections.services.updateOne(
      { name: pkg.name },
      {
        $set: {
          ...pkg,
          categoryId: categoryIds.get(category),
          managerId: manager._id.toString(),
          visible: true,
          isDeleted: false,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );
    if (result.upsertedCount > 0) inserted += 1;
    else if (result.modifiedCount > 0) updated += 1;
  }
  console.log(`Packages inserted: ${inserted}, updated: ${updated}, total seeded: ${PACKAGES.length}`);

  const liveCount = await collections.services.countDocuments({ visible: true, isDeleted: { $ne: true } });
  console.log(`Visible packages in MongoDB now: ${liveCount}`);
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
