export interface Product {
  id: number;
  name: string;
  subtitle: string;
  category: string;
  categories?: string[];
  weight: string;
  price: number;
  eggless: boolean;
  tag?: string;
  image: string;
  permalink?: string;
}

export interface CategoryCard {
  id: string;
  title: string;
  count: string;
  filterKey: string;
  image: string;
}

export interface Outlet {
  city: string;
  address: string;
  hours: string;
  phone: string;
  services: string;
  featured?: boolean;
  image: string;
}

// Default fallback categories (replaced automatically once /api/catalog loads)
export const CATEGORIES: CategoryCard[] = [
  {
    id: "cake-cans",
    title: "Lov'u'da Cake Cans",
    count: "8 Flavours",
    filterKey: "Cake Cans",
    image:
      "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "signature-cakes",
    title: "Signature Cakes",
    count: "16 Varieties",
    filterKey: "Cakes",
    image:
      "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "pastries",
    title: "Fresh Pastries & Tubs",
    count: "12 Varieties",
    filterKey: "Pastries",
    image:
      "https://images.unsplash.com/photo-1550617931-e17a7b70dce2?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "cafe-menu",
    title: "Continental & Cafe",
    count: "Full Menu",
    filterKey: "All",
    image:
      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80",
  },
];

// Offline fallback items only — live WooCommerce products override these in page.tsx
export const PRODUCTS: Product[] = [
  {
    id: 1,
    name: "Red Velvet Cream Cheese Can",
    subtitle: "Cocoa buttermilk sponge layered with whipped mascarpone",
    category: "Cake Cans",
    categories: ["Cake Cans"],
    weight: "250 ml",
    price: 199,
    eggless: true,
    tag: "Bestseller",
    image:
      "https://images.unsplash.com/photo-1586788680434-30d324b2d46f?auto=format&fit=crop&w=700&q=80",
  },
  {
    id: 2,
    name: "Malabar Tender Coconut Can",
    subtitle: "Fresh elaneer pulp, coconut milk soak & white chocolate",
    category: "Cake Cans",
    categories: ["Cake Cans"],
    weight: "250 ml",
    price: 219,
    eggless: true,
    tag: "New",
    image:
      "https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=700&q=80",
  },
  {
    id: 3,
    name: "Belgian Roast Almond Truffle",
    subtitle: "54% dark couverture ganache with toasted almond praline",
    category: "Signature Cakes",
    categories: ["Signature Cakes", "Cakes"],
    weight: "500 g",
    price: 950,
    eggless: false,
    image:
      "https://images.unsplash.com/photo-1606890737304-57a1ca8a5b62?auto=format&fit=crop&w=700&q=80",
  },
  {
    id: 4,
    name: "Lotus Biscoff Baked Cheesecake",
    subtitle: "Caramelised speculoos crust topped with warm Biscoff spread",
    category: "Signature Cakes",
    categories: ["Signature Cakes", "Cakes"],
    weight: "500 g",
    price: 1100,
    eggless: true,
    tag: "Popular",
    image:
      "https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=700&q=80",
  },
  {
    id: 5,
    name: "Ferrero Hazelnut Crunch Can",
    subtitle: "Gianduja chocolate mousse, feuilletine & roasted hazelnuts",
    category: "Cake Cans",
    categories: ["Cake Cans"],
    weight: "250 ml",
    price: 249,
    eggless: false,
    image:
      "https://images.unsplash.com/photo-1535141192574-5d4897c12636?auto=format&fit=crop&w=700&q=80",
  },
  {
    id: 6,
    name: "Pistachio Kunafa Milk Cake",
    subtitle: "Crisp buttered kataifi pastry over saffron-pistachio tres leches",
    category: "Pastries",
    categories: ["Pastries"],
    weight: "300 g",
    price: 320,
    eggless: true,
    tag: "Seasonal",
    image:
      "https://images.unsplash.com/photo-1587314168485-3236d6710814?auto=format&fit=crop&w=700&q=80",
  },
  {
    id: 7,
    name: "Classic Honey & Fig Cake",
    subtitle: "Spiced wildflower honey sponge with stewed figs & sour cream",
    category: "Signature Cakes",
    categories: ["Signature Cakes", "Cakes"],
    weight: "500 g",
    price: 880,
    eggless: false,
    image:
      "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=700&q=80",
  },
  {
    id: 8,
    name: "Raffaello Coconut Almond Tub",
    subtitle: "Whipped almond cream, wafer crunch & desiccated coconut",
    category: "Pastries",
    categories: ["Pastries"],
    weight: "250 g",
    price: 260,
    eggless: true,
    image:
      "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=700&q=80",
  },
];

export const OUTLETS: Outlet[] = [
  {
    city: "Kochi",
    address: "Stadium Link Rd, Kaloor",
    hours: "10:30 am - 11:30 pm",
    phone: "+91 7559 000 101",
    services: "Dine-in & Pickup",
    image:
      "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80",
  },
  {
    city: "Vatakara",
    address: "Puthiyappu, NH 66",
    hours: "10:00 am - 11:00 pm",
    phone: "+91 7559 000 102",
    services: "Dessert Lounge",
    image:
      "https://images.unsplash.com/photo-1559925393-8be0ec4767c8?auto=format&fit=crop&w=800&q=80",
  },
  {
    city: "Payyanur",
    address: "Perumba Bypass Road",
    hours: "10:00 am - 10:30 pm",
    phone: "+91 7559 000 103",
    services: "Dine-in & Cakes",
    image:
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80",
  },
  {
    city: "Kanhangad",
    address: "Opp. Old Kailas Theatre",
    hours: "10:30 am - 11:00 pm",
    phone: "+91 7559 000 104",
    services: "Dine-in & Takeaway",
    image:
      "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=800&q=80",
  },
  {
    city: "Kannur",
    address: "Prabhat Junction, Fort Rd",
    hours: "10:00 am - 11:00 pm",
    phone: "+91 7559 000 105",
    services: "Dessert Lounge",
    image:
      "https://images.unsplash.com/photo-1521017432531-fbd92d768814?auto=format&fit=crop&w=800&q=80",
  },
];