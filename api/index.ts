// @ts-nocheck
// Auto-generated self-contained Serverless entrypoint for Vercel (/api/*)


// src/server/apiApp.ts
import crypto3 from "crypto";
import express from "express";
import fs2 from "fs";
import path2 from "path";

// src/data/seedData.ts
var INITIAL_PRODUCTS = [
  {
    id: "prod-1",
    name: "\u0633\u0645\u0627\u0639\u0627\u062A \u0628\u0644\u0648\u062A\u0648\u062B",
    category: "\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0627\u062A",
    company: "\u0633\u0627\u0648\u0646\u062F \u0628\u0631\u0648",
    itemType: "goods",
    sku: "EL-1001",
    barcode: "6281001001012",
    extraBarcodes: ["6281001001019"],
    hidden: false,
    price: 120,
    wholesalePrice: 105,
    minPrice: 95,
    costPrice: 82,
    lastCost: 82,
    avgCost: 80.5,
    stock: 42,
    location: "\u0631\u0641 A-01",
    expiryDate: "",
    priceTiers: [{ minQty: 5, price: 110 }],
    image: "/src/assets/images/earbuds_bluetooth_1797162220798.jpg",
    isShortcut: true
  },
  {
    id: "prod-2",
    name: "\u0634\u0627\u062D\u0646 \u0633\u0631\u064A\u0639",
    category: "\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0627\u062A",
    company: "\u0623\u0646\u0643\u0631 \u0628\u0644\u0633",
    itemType: "goods",
    sku: "EL-1002",
    barcode: "6281001001029",
    extraBarcodes: [],
    hidden: false,
    price: 35,
    wholesalePrice: 28,
    minPrice: 25,
    costPrice: 20,
    lastCost: 20,
    avgCost: 19.5,
    stock: 28,
    location: "\u0631\u0641 A-02",
    expiryDate: "",
    priceTiers: [{ minQty: 10, price: 30 }],
    image: "/src/assets/images/fast_charger_1797162218071.jpg",
    isShortcut: true
  },
  {
    id: "prod-3",
    name: "\u0643\u0627\u0628\u0644 \u062A\u0627\u064A\u0628 \u0633\u064A",
    category: "\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0627\u062A",
    company: "\u0623\u0646\u0643\u0631 \u0628\u0644\u0633",
    itemType: "goods",
    sku: "EL-1003",
    barcode: "6281001001036",
    extraBarcodes: [],
    hidden: false,
    price: 25,
    wholesalePrice: 18,
    minPrice: 15,
    costPrice: 12,
    lastCost: 12,
    avgCost: 11.8,
    stock: 64,
    location: "\u0631\u0641 A-03",
    expiryDate: "",
    priceTiers: [{ minQty: 10, price: 20 }],
    image: "/src/assets/images/type_c_cable_1797162219646.jpg",
    isShortcut: true
  },
  {
    id: "prod-4",
    name: "\u0633\u0627\u0639\u0629 \u0630\u0643\u064A\u0629 \u0628\u0631\u0648",
    category: "\u0647\u0648\u0627\u062A\u0641 \u0648\u0645\u0644\u062D\u0642\u0627\u062A",
    company: "\u0633\u0645\u0627\u0631\u062A \u062A\u0643",
    itemType: "goods",
    sku: "PH-2001",
    barcode: "6281001002019",
    extraBarcodes: [],
    hidden: false,
    price: 290,
    wholesalePrice: 260,
    minPrice: 245,
    costPrice: 210,
    lastCost: 210,
    avgCost: 208,
    stock: 14,
    location: "\u0641\u0627\u062A\u0631\u064A\u0646\u0629 B-01",
    expiryDate: "",
    priceTiers: [],
    image: "/src/assets/images/smart_watch_1797162218381.jpg",
    isShortcut: true
  },
  {
    id: "prod-5",
    name: "\u062D\u0627\u0641\u0638\u0629 \u0647\u0627\u062A\u0641 \u062C\u0644\u062F\u064A\u0629",
    category: "\u0647\u0648\u0627\u062A\u0641 \u0648\u0645\u0644\u062D\u0642\u0627\u062A",
    company: "\u0643\u064A\u0633 \u0645\u0627\u0633\u062A\u0631",
    itemType: "goods",
    sku: "PH-2002",
    barcode: "6281001002026",
    extraBarcodes: [],
    hidden: false,
    price: 45,
    wholesalePrice: 35,
    minPrice: 30,
    costPrice: 22,
    lastCost: 22,
    avgCost: 22,
    stock: 35,
    location: "\u0631\u0641 B-04",
    expiryDate: "",
    priceTiers: [],
    isShortcut: false
  },
  {
    id: "prod-6",
    name: "\u0639\u0637\u0631 \u0639\u0648\u062F \u0641\u0627\u062E\u0631 100\u0645\u0644",
    category: "\u0627\u0644\u0639\u0637\u0648\u0631",
    company: "\u0627\u0644\u0639\u0648\u062F \u0627\u0644\u0645\u0644\u0643\u064A",
    itemType: "goods",
    sku: "PF-3001",
    barcode: "6281001003016",
    extraBarcodes: [],
    hidden: false,
    price: 185,
    wholesalePrice: 155,
    minPrice: 145,
    costPrice: 115,
    lastCost: 115,
    avgCost: 115,
    stock: 19,
    location: "\u0642\u0633\u0645 \u0627\u0644\u0639\u0637\u0648\u0631 C-01",
    expiryDate: "2028/06/30",
    priceTiers: [],
    isShortcut: false
  },
  {
    id: "prod-7",
    name: "\u063A\u0644\u0627\u064A\u0629 \u0643\u0647\u0631\u0628\u0627\u0626\u064A\u0629 \u0633\u062A\u064A\u0644",
    category: "\u0623\u062C\u0647\u0632\u0629 \u0645\u0646\u0632\u0644\u064A\u0629",
    company: "\u0647\u0648\u0645 \u0644\u0627\u064A\u0646",
    itemType: "goods",
    sku: "HM-4001",
    barcode: "6281001004013",
    extraBarcodes: [],
    hidden: false,
    price: 140,
    wholesalePrice: 120,
    minPrice: 110,
    costPrice: 95,
    lastCost: 95,
    avgCost: 95,
    stock: 9,
    location: "\u0645\u0645\u0631 D-02",
    expiryDate: "",
    priceTiers: [],
    isShortcut: false
  },
  {
    id: "prod-8",
    name: "\u0642\u0645\u064A\u0635 \u0642\u0637\u0646\u064A \u0643\u0644\u0627\u0633\u064A\u0643",
    category: "\u0627\u0644\u0645\u0644\u0627\u0628\u0633",
    company: "\u0643\u0644\u0627\u0633\u064A\u0643 \u0648\u064A\u0631",
    itemType: "goods",
    sku: "CL-5001",
    barcode: "6281001005010",
    extraBarcodes: [],
    hidden: false,
    price: 95,
    wholesalePrice: 78,
    minPrice: 70,
    costPrice: 55,
    lastCost: 55,
    avgCost: 55,
    stock: 23,
    location: "\u0633\u062A\u0627\u0646\u062F E-01",
    expiryDate: "",
    priceTiers: [],
    isShortcut: false
  },
  {
    id: "prod-9",
    name: "\u0628\u0646 \u0639\u0631\u0628\u064A \u0645\u062D\u0645\u0635 500\u062C\u0645",
    category: "\u0633\u0648\u0628\u0631\u0645\u0627\u0631\u0643\u062A",
    company: "\u0645\u0630\u0627\u0642 \u0627\u0644\u0623\u0635\u0627\u0644\u0629",
    itemType: "goods",
    sku: "SM-6001",
    barcode: "6281001006017",
    extraBarcodes: [],
    hidden: false,
    price: 38,
    wholesalePrice: 32,
    minPrice: 29,
    costPrice: 24,
    lastCost: 24,
    avgCost: 24,
    stock: 50,
    location: "\u0631\u0641 F-02",
    expiryDate: "2027/05/15",
    priceTiers: [{ minQty: 6, price: 34 }],
    isShortcut: false
  }
];
var INITIAL_CUSTOMERS = [
  {
    id: "cust-1",
    name: "\u0623\u062D\u0645\u062F \u0645\u062D\u0645\u062F \u0627\u0644\u0645\u0646\u0635\u0648\u0631\u064A",
    phone: "0912345678",
    city: "\u0637\u0631\u0627\u0628\u0644\u0633",
    balance: 0,
    totalPurchases: 1420.5,
    createdAt: "2026/10/04"
  },
  {
    id: "cust-2",
    name: "\u0633\u0627\u0644\u0645\u0629 \u0639\u0628\u062F \u0627\u0644\u0644\u0647 \u0627\u0644\u0648\u0631\u0641\u0644\u064A",
    phone: "0928765432",
    city: "\u0628\u0646\u063A\u0627\u0632\u064A",
    balance: 180,
    totalPurchases: 890,
    createdAt: "2026/11/12"
  },
  {
    id: "cust-3",
    name: "\u062E\u0627\u0644\u062F \u0625\u0628\u0631\u0627\u0647\u064A\u0645 \u0627\u0644\u0634\u0631\u064A\u0641",
    phone: "0945551122",
    city: "\u0645\u0635\u0631\u0627\u062A\u0629",
    balance: 0,
    totalPurchases: 640,
    createdAt: "2026/11/28"
  }
];
var INITIAL_SUPPLIERS = [
  { id: "sup-1", name: "\u0634\u0631\u0643\u0629 \u0627\u0644\u062A\u0642\u0646\u064A\u0629 \u0627\u0644\u062D\u062F\u064A\u062B\u0629 \u0644\u0644\u0627\u0633\u062A\u064A\u0631\u0627\u062F", phone: "0911122334", balance: 450 },
  { id: "sup-2", name: "\u0645\u0624\u0633\u0633\u0629 \u0627\u0644\u0646\u0648\u0631 \u0644\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0627\u062A", phone: "0924455667", balance: 0 }
];
var INITIAL_ACTIVE_INVOICE = {
  id: "inv-125",
  number: "#000125",
  date: "2026/12/13",
  time: "09:41 \u0635",
  customerId: null,
  customerName: null,
  items: [
    {
      id: "row-1",
      productId: "prod-1",
      name: "\u0633\u0645\u0627\u0639\u0627\u062A \u0628\u0644\u0648\u062A\u0648\u062B",
      category: "\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0627\u062A",
      sku: "EL-1001",
      unitPrice: 120,
      costPrice: 82,
      quantity: 1
    },
    {
      id: "row-2",
      productId: "prod-2",
      name: "\u0634\u0627\u062D\u0646 \u0633\u0631\u064A\u0639",
      category: "\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0627\u062A",
      sku: "EL-1002",
      unitPrice: 35,
      costPrice: 20,
      quantity: 2
    },
    {
      id: "row-3",
      productId: "prod-3",
      name: "\u0643\u0627\u0628\u0644 \u062A\u0627\u064A\u0628 \u0633\u064A",
      category: "\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0627\u062A",
      sku: "EL-1003",
      unitPrice: 25,
      costPrice: 12,
      quantity: 1
    }
  ],
  discountType: "fixed",
  discountValue: 0,
  taxRate: 0.15,
  paymentMethod: "cash",
  paidAmount: 247.25,
  hasCustomPaid: false,
  status: "draft",
  createdAt: Date.now()
};
var INITIAL_COMPLETED_INVOICES = [
  {
    id: "inv-124",
    number: "#000124",
    date: "2026/12/13",
    time: "09:12 \u0635",
    customerId: "cust-1",
    customerName: "\u0623\u062D\u0645\u062F \u0645\u062D\u0645\u062F \u0627\u0644\u0645\u0646\u0635\u0648\u0631\u064A",
    items: [
      {
        id: "hist-1",
        productId: "prod-4",
        name: "\u0633\u0627\u0639\u0629 \u0630\u0643\u064A\u0629 \u0628\u0631\u0648",
        category: "\u0647\u0648\u0627\u062A\u0641 \u0648\u0645\u0644\u062D\u0642\u0627\u062A",
        sku: "PH-2001",
        unitPrice: 290,
        costPrice: 210,
        quantity: 1
      },
      {
        id: "hist-2",
        productId: "prod-3",
        name: "\u0643\u0627\u0628\u0644 \u062A\u0627\u064A\u0628 \u0633\u064A",
        category: "\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0627\u062A",
        sku: "EL-1003",
        unitPrice: 25,
        costPrice: 12,
        quantity: 2
      }
    ],
    discountType: "fixed",
    discountValue: 0,
    taxRate: 0.15,
    paymentMethod: "card",
    paidAmount: 391,
    hasCustomPaid: true,
    status: "completed",
    createdAt: Date.now() - 36e5,
    completedAt: Date.now() - 35e5
  },
  {
    id: "inv-123",
    number: "#000123",
    date: "2026/12/12",
    time: "06:45 \u0645",
    customerId: "cust-2",
    customerName: "\u0633\u0627\u0644\u0645\u0629 \u0639\u0628\u062F \u0627\u0644\u0644\u0647 \u0627\u0644\u0648\u0631\u0641\u0644\u064A",
    items: [
      {
        id: "hist-3",
        productId: "prod-6",
        name: "\u0639\u0637\u0631 \u0639\u0648\u062F \u0641\u0627\u062E\u0631 100\u0645\u0644",
        category: "\u0627\u0644\u0639\u0637\u0648\u0631",
        sku: "PF-3001",
        unitPrice: 185,
        costPrice: 115,
        quantity: 2
      },
      {
        id: "hist-4",
        productId: "prod-7",
        name: "\u063A\u0644\u0627\u064A\u0629 \u0643\u0647\u0631\u0628\u0627\u0626\u064A\u0629 \u0633\u062A\u064A\u0644",
        category: "\u0623\u062C\u0647\u0632\u0629 \u0645\u0646\u0632\u0644\u064A\u0629",
        sku: "HM-4001",
        unitPrice: 140,
        costPrice: 95,
        quantity: 1
      }
    ],
    discountType: "fixed",
    discountValue: 10,
    taxRate: 0.15,
    paymentMethod: "cash",
    paidAmount: 575,
    hasCustomPaid: true,
    status: "completed",
    createdAt: Date.now() - 864e5,
    completedAt: Date.now() - 86e6
  }
];
var INITIAL_RETURNS = [];
var INITIAL_PURCHASES = [
  {
    id: "pur-1",
    number: "PO-0041",
    orderNumber: 5,
    supplierId: "sup-1",
    supplierName: "\u0634\u0631\u0643\u0629 \u0627\u0644\u062A\u0642\u0646\u064A\u0629 \u0627\u0644\u062D\u062F\u064A\u062B\u0629 \u0644\u0644\u0627\u0633\u062A\u064A\u0631\u0627\u062F",
    supplierRef: "INV-8821",
    date: "2026/12/12",
    time: "04:15 \u0645",
    items: [
      { productId: "prod-1", name: "\u0633\u0645\u0627\u0639\u0627\u062A \u0628\u0644\u0648\u062A\u0648\u062B", quantity: 10, boxes: 1, unitCost: 82 },
      { productId: "prod-2", name: "\u0634\u0627\u062D\u0646 \u0633\u0631\u064A\u0639", quantity: 15, boxes: 1, unitCost: 20 }
    ],
    totalCost: 1120,
    paidAmount: 670,
    withdrawFromCash: false,
    isPaid: false,
    isReturn: false,
    notes: "\u062A\u0648\u0631\u064A\u062F \u062F\u0641\u0639\u0629 \u062F\u064A\u0633\u0645\u0628\u0631 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629"
  }
];
var INITIAL_DAMAGED = [
  {
    id: "dmg-1",
    number: "DMG-0004",
    date: "2026/12/12",
    time: "02:10 \u0645",
    productId: "prod-3",
    productName: "\u0643\u0627\u0628\u0644 \u062A\u0627\u064A\u0628 \u0633\u064A",
    quantity: 2,
    unitCost: 12,
    totalLoss: 24,
    reason: "\u062A\u0644\u0641 \u062A\u063A\u0644\u064A\u0641 \u0623\u062B\u0646\u0627\u0621 \u0627\u0644\u0646\u0642\u0644"
  }
];
var INITIAL_VOUCHERS = [
  {
    id: "vch-1",
    number: "EXP-0018",
    type: "expense",
    amount: 45,
    partyName: "\u0641\u0648\u0627\u062A\u064A\u0631 \u0627\u0644\u0643\u0647\u0631\u0628\u0627\u0621 \u0648\u0627\u0644\u0625\u0646\u062A\u0631\u0646\u062A",
    note: "\u0633\u062F\u0627\u062F \u0628\u0627\u0642\u0629 \u0627\u0644\u0625\u0646\u062A\u0631\u0646\u062A \u0644\u0644\u0645\u062A\u062C\u0631",
    date: "2026/12/13",
    time: "08:50 \u0635",
    createdAt: Date.now() - 54e5
  },
  {
    id: "vch-2",
    number: "RCV-0011",
    type: "receipt",
    amount: 120,
    partyName: "\u0633\u0627\u0644\u0645\u0629 \u0639\u0628\u062F \u0627\u0644\u0644\u0647 \u0627\u0644\u0648\u0631\u0641\u0644\u064A",
    customerId: "cust-2",
    note: "\u062F\u0641\u0639\u0629 \u0645\u0646 \u062D\u0633\u0627\u0628 \u0622\u062C\u0644 \u0633\u0627\u0628\u0642",
    date: "2026/12/12",
    time: "05:30 \u0645",
    createdAt: Date.now() - 54e6
  }
];
var INITIAL_USERS = [
  {
    id: "usr-1",
    name: "\u0637\u0627\u0631\u0642 \u0627\u0644\u0641\u064A\u062A\u0648\u0631\u064A",
    role: "\u0645\u062F\u064A\u0631 \u0646\u0642\u0637\u0629 \u0627\u0644\u0628\u064A\u0639",
    pin: "1234",
    active: true,
    canOverridePrice: true,
    canNegativeStock: false,
    canGiveDiscount: true,
    canProcessReturns: true,
    canViewHomeDashboard: true,
    canViewProfits: true,
    canViewFinancials: true,
    canManageInventory: true,
    canManagePurchases: true,
    canManageUsers: true,
    canManageSettings: true
  },
  {
    id: "usr-2",
    name: "\u0623\u0645\u064A\u0631\u0629 \u0627\u0644\u0632\u0646\u062A\u0627\u0646\u064A",
    role: "\u0643\u0627\u0634\u064A\u0631 \u0645\u0628\u064A\u0639\u0627\u062A",
    pin: "4321",
    active: false,
    canOverridePrice: false,
    canNegativeStock: false,
    canGiveDiscount: true,
    canProcessReturns: false,
    canViewHomeDashboard: true,
    canViewProfits: false,
    canViewFinancials: false,
    canManageInventory: false,
    canManagePurchases: false,
    canManageUsers: false,
    canManageSettings: false
  }
];
var INITIAL_NOTIFICATIONS = [
  {
    id: "notif-1",
    title: "\u062A\u0646\u0628\u064A\u0647 \u0645\u062E\u0632\u0648\u0646 \u0645\u0646\u062E\u0641\u0636",
    message: '\u0627\u0644\u0635\u0646\u0641 "\u063A\u0644\u0627\u064A\u0629 \u0643\u0647\u0631\u0628\u0627\u0626\u064A\u0629 \u0633\u062A\u064A\u0644" \u0648\u0635\u0644 \u0625\u0644\u0649 9 \u0642\u0637\u0639 \u0641\u0642\u0637 \u0641\u064A \u0627\u0644\u0645\u062E\u0632\u0648\u0646.',
    time: "\u0645\u0646\u0630 15 \u062F\u0642\u064A\u0642\u0629",
    read: false,
    type: "stock",
    priority: "warning",
    actionSection: "purchases_invoice",
    actionLabel: "\u0637\u0644\u0628 \u062A\u0648\u0631\u064A\u062F",
    createdAt: Date.now() - 9e5
  },
  {
    id: "notif-2",
    title: "\u062A\u0645 \u0627\u0639\u062A\u0645\u0627\u062F \u0641\u0627\u062A\u0648\u0631\u0629 #000124",
    message: "\u062F\u0641\u0639 \u0628\u0627\u0644\u0628\u0637\u0627\u0642\u0629 \u0628\u0642\u064A\u0645\u0629 391.00 \u062F.\u0644 \u0644\u0644\u0639\u0645\u064A\u0644 \u0623\u062D\u0645\u062F \u0645\u062D\u0645\u062F \u0627\u0644\u0645\u0646\u0635\u0648\u0631\u064A.",
    time: "\u0645\u0646\u0630 30 \u062F\u0642\u064A\u0642\u0629",
    read: false,
    type: "sale",
    priority: "success",
    actionSection: "reports",
    actionLabel: "\u0639\u0631\u0636 \u0627\u0644\u0641\u0648\u0627\u062A\u064A\u0631",
    createdAt: Date.now() - 18e5
  },
  {
    id: "notif-3",
    title: "\u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0648\u0631\u062F\u064A\u0629 \u0627\u0644\u0635\u0628\u0627\u062D\u064A\u0629",
    message: "\u062A\u0645 \u0641\u062A\u062D \u062F\u0631\u062C \u0627\u0644\u0646\u0642\u062F\u064A\u0629 \u0628\u0631\u0635\u064A\u062F \u0627\u0641\u062A\u062A\u0627\u062D\u064A 500.00 \u062F.\u0644 \u0648\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0636\u0631\u064A\u0628\u0629 15%.",
    time: "09:00 \u0635",
    read: false,
    type: "system",
    priority: "info",
    actionSection: "accounts_eod",
    actionLabel: "\u062E\u0632\u064A\u0646\u0629 \u0627\u0644\u064A\u0648\u0645",
    createdAt: Date.now() - 36e5
  }
];
var INITIAL_EOD_CLOSINGS = [];
var INITIAL_SETTINGS = {
  storeName: "\u0627\u0644\u0623\u0645\u064A\u0631\u0629 \u0644\u0644\u0647\u0627\u062A\u0641 \u0627\u0644\u0646\u0642\u0627\u0644",
  storeSubtitle: "\u0646\u0638\u0627\u0645 \u0646\u0642\u0627\u0637 \u0628\u064A\u0639 \u0648\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0623\u0639\u0645\u0627\u0644",
  storePhone: "091-0000000",
  storeAddress: "\u0637\u0631\u0627\u0628\u0644\u0633 \xB7 \u0634\u0627\u0631\u0639 \u0627\u0644\u062C\u0645\u0647\u0648\u0631\u064A\u0629",
  invoiceFooterNote: "\u0634\u0643\u0631\u0627\u064B \u0644\u062A\u0633\u0648\u0642\u0643\u0645 \u0645\u0639\u0646\u0627 \xB7 \u0627\u0644\u0628\u0636\u0627\u0639\u0629 \u0627\u0644\u0645\u0628\u0627\u0639\u0629 \u062A\u0631\u062F \u0648\u062A\u0633\u062A\u0628\u062F\u0644 \u062E\u0644\u0627\u0644 3 \u0623\u064A\u0627\u0645 \u0648\u0641\u0642 \u0627\u0644\u0634\u0631\u0648\u0637",
  cashierName: "\u0637\u0627\u0631\u0642 \u0627\u0644\u0641\u064A\u062A\u0648\u0631\u064A",
  cashierRole: "\u0645\u062F\u064A\u0631 \u0646\u0642\u0637\u0629 \u0627\u0644\u0628\u064A\u0639",
  isOnline: true,
  allowNegativeStock: false,
  allowPriceOverride: true,
  allowDiscount: true,
  allowReturns: true,
  canViewHomeDashboard: true,
  canViewProfits: true,
  canViewFinancials: true,
  canManageInventory: true,
  canManagePurchases: true,
  canManageUsers: true,
  canManageSettings: true,
  taxEnabled: true,
  taxRate: 0.15,
  openingCash: 500,
  soundAlerts: true,
  pushNotifications: false,
  printerPaperWidth: "80mm",
  autoPrintOnSale: false,
  openCashDrawerOnPrint: true,
  scannerBeepEnabled: true
};

// src/utils/shopConfigDefaults.ts
var SHOP_THEME_PRESETS = {
  emerald_gold: {
    id: "emerald_gold",
    name: "\u0627\u0644\u0632\u0645\u0631\u062F \u0627\u0644\u0645\u0644\u0643\u064A \u0648\u0627\u0644\u0630\u0647\u0628\u064A",
    subtitle: "\u0627\u0644\u0647\u0648\u064A\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0627\u0644\u0641\u0627\u062E\u0631\u0629 (\u0627\u0644\u0623\u0645\u064A\u0631\u0629)",
    primaryColor: "#003D26",
    deepColor: "#002A1B",
    accentColor: "#087A43",
    goldColor: "#D6B66D",
    backgroundColor: "#F5F7F8"
  },
  obsidian_gold: {
    id: "obsidian_gold",
    name: "\u0627\u0644\u0623\u0648\u0628\u0633\u064A\u062F\u064A\u0627\u0646 \u0627\u0644\u0623\u0633\u0648\u062F \u0648\u0627\u0644\u0630\u0647\u0628",
    subtitle: "\u0637\u0627\u0628\u0639 \u062F\u0627\u0643\u0646 \u0641\u0627\u062E\u0631 \u0644\u0644\u0623\u062C\u0647\u0632\u0629 \u0648\u0627\u0644\u0645\u0627\u0631\u0643\u0627\u062A",
    primaryColor: "#14171F",
    deepColor: "#0B0D12",
    accentColor: "#C59B38",
    goldColor: "#E5C675",
    backgroundColor: "#F4F4F6"
  },
  sapphire_silver: {
    id: "sapphire_silver",
    name: "\u0627\u0644\u064A\u0627\u0642\u0648\u062A \u0627\u0644\u0623\u0632\u0631\u0642 \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A",
    subtitle: "\u0645\u0638\u0647\u0631 \u062A\u0642\u0646\u064A \u062D\u062F\u064A\u062B \u0648\u0623\u0646\u064A\u0642",
    primaryColor: "#0B2E59",
    deepColor: "#071D3A",
    accentColor: "#1665C1",
    goldColor: "#E2C06D",
    backgroundColor: "#F4F7FB"
  },
  pearl_emerald: {
    id: "pearl_emerald",
    name: "\u0627\u0644\u0644\u0624\u0644\u0624\u064A \u0627\u0644\u0623\u062E\u0636\u0631 \u0627\u0644\u0647\u0627\u062F\u0626",
    subtitle: "\u062A\u0628\u0627\u064A\u0646 \u062F\u0627\u0641\u0626 \u0648\u062E\u0641\u064A\u0641 \u0644\u0644\u0639\u064A\u0646",
    primaryColor: "#0E4B3B",
    deepColor: "#073227",
    accentColor: "#15805D",
    goldColor: "#CFA85D",
    backgroundColor: "#F8F8F5"
  }
};
var DEFAULT_LIBYAN_CITIES = [
  "\u0637\u0631\u0627\u0628\u0644\u0633",
  "\u0628\u0646\u063A\u0627\u0632\u064A",
  "\u0645\u0635\u0631\u0627\u062A\u0629",
  "\u0627\u0644\u0632\u0627\u0648\u064A\u0629",
  "\u0632\u0644\u064A\u062A\u0646",
  "\u0627\u0644\u062E\u0645\u0633",
  "\u0633\u0628\u0647\u0627",
  "\u0627\u0644\u0628\u064A\u0636\u0627\u0621",
  "\u062F\u0631\u0646\u0629",
  "\u0635\u0628\u0631\u0627\u062A\u0629",
  "\u063A\u0631\u064A\u0627\u0646"
];
var DEFAULT_QUICK_SERVICES = [
  { key: "categories", label: "\u062C\u0645\u064A\u0639 \u0627\u0644\u0623\u0642\u0633\u0627\u0645", enabled: true },
  { key: "wallet", label: "\u0645\u062D\u0641\u0638\u062A\u064A", enabled: true },
  { key: "deals", label: "\u0639\u0631\u0648\u0636 \u0648\u062E\u062F\u0645\u0627\u062A", enabled: true },
  { key: "warranty", label: "\u0636\u0645\u0627\u0646 \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A", enabled: true },
  { key: "support", label: "\u062E\u062F\u0645\u0627\u062A \u0627\u0644\u0632\u0628\u0627\u0626\u0646", enabled: true }
];
var DEFAULT_HERO_SLIDES = [
  {
    id: "slide-1",
    badge: "\u0639\u0631\u0648\u0636 \u062D\u0635\u0631\u064A\u0629",
    titleTop: "\u0623\u062D\u062F\u062B \u0627\u0644\u0647\u0648\u0627\u062A\u0641",
    titleGold: "\u0628\u0623\u0641\u0636\u0644 \u0627\u0644\u0623\u0633\u0639\u0627\u0631",
    ctaLabel: "\u062A\u0633\u0648\u0642 \u0627\u0644\u0622\u0646",
    image: "",
    filterKeyword: "",
    enabled: true
  },
  {
    id: "slide-2",
    badge: "\u062A\u0634\u0643\u064A\u0644\u0629 \u0645\u0645\u064A\u0632\u0629",
    titleTop: "\u0633\u0645\u0627\u0639\u0627\u062A \u0623\u0635\u0644\u064A\u0629",
    titleGold: "\u0628\u0635\u0648\u062A \u0646\u0642\u064A \u0648\u0639\u0632\u0644 \u0641\u0627\u0626\u0642",
    ctaLabel: "\u062A\u0633\u0648\u0642 \u0627\u0644\u0622\u0646",
    image: "",
    filterKeyword: "\u0633\u0645\u0627\u0639",
    enabled: true
  },
  {
    id: "slide-3",
    badge: "\u062C\u0648\u062F\u0629 \u0645\u0636\u0645\u0648\u0646\u0629",
    titleTop: "\u0633\u0627\u0639\u0627\u062A \u0648\u0625\u0643\u0633\u0633\u0648\u0627\u0631\u0627\u062A",
    titleGold: "\u062A\u0648\u0627\u0643\u0628 \u064A\u0648\u0645\u0643 \u0628\u062B\u0642\u0629",
    ctaLabel: "\u062A\u0633\u0648\u0642 \u0627\u0644\u0622\u0646",
    image: "",
    filterKeyword: "\u0625\u0644\u0643\u062A\u0631\u0648\u0646",
    enabled: true
  }
];
function createDefaultStorefrontConfig() {
  const preset = SHOP_THEME_PRESETS.emerald_gold;
  return {
    storeNameOverride: "",
    brandBadgeText: "\u0644\u0644\u0647\u0627\u062A\u0641 \u0627\u0644\u0646\u0642\u0627\u0644",
    storeSubtitleOverride: "",
    logoUrl: "",
    announcementEnabled: false,
    announcementText: "\u062A\u0648\u0635\u064A\u0644 \u0633\u0631\u064A\u0639 \u0644\u062C\u0645\u064A\u0639 \u0627\u0644\u0645\u062F\u0646 \u0627\u0644\u0644\u064A\u0628\u064A\u0629 \u0645\u0639 \u0625\u0645\u0643\u0627\u0646\u064A\u0629 \u0627\u0644\u0645\u0639\u0627\u064A\u0646\u0629 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645",
    announcementBgColor: "#002A1B",
    themePreset: "emerald_gold",
    primaryColor: preset.primaryColor,
    deepColor: preset.deepColor,
    accentColor: preset.accentColor,
    goldColor: preset.goldColor,
    backgroundColor: preset.backgroundColor,
    heroSlides: DEFAULT_HERO_SLIDES.map((s) => ({ ...s })),
    promoBannerEnabled: true,
    promoBannerTitle: "\u062E\u0635\u0648\u0645\u0627\u062A \u0645\u0645\u064A\u0632\u0629",
    promoBannerSubtitle: "\u0639\u0644\u0649 \u0645\u062C\u0645\u0648\u0639\u0629 \u0645\u062E\u062A\u0627\u0631\u0629 \u0645\u0646 \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A",
    promoBannerCta: "\u0627\u0633\u062A\u0639\u0631\u0636 \u0627\u0644\u0639\u0631\u0648\u0636",
    showQuickServices: true,
    quickServices: DEFAULT_QUICK_SERVICES.map((q) => ({ ...q })),
    catalogSectionTitle: "\u0623\u062D\u062F\u062B \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A",
    initialGridCount: 8,
    defaultSortMode: "featured",
    hideOutOfStock: false,
    showStockBadge: false,
    categoryOrder: [],
    hiddenCategories: [],
    warrantyTitle: "\u0636\u0645\u0627\u0646 \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u0648\u0627\u0644\u062C\u0648\u062F\u0629",
    warrantyItems: [
      {
        title: "\u0641\u062D\u0635 \u0648\u0636\u0645\u0627\u0646 \u0627\u0644\u062C\u0648\u062F\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629",
        body: "\u062C\u0645\u064A\u0639 \u0627\u0644\u0647\u0648\u0627\u062A\u0641 \u0648\u0627\u0644\u0625\u0643\u0633\u0633\u0648\u0627\u0631\u0627\u062A \u0623\u0635\u0644\u064A\u0629 \u0648\u0645\u0641\u062D\u0648\u0635\u0629 \u0642\u0628\u0644 \u0627\u0644\u062A\u0633\u0644\u064A\u0645 \u0645\u0639 \u0625\u0645\u0643\u0627\u0646\u064A\u0629 \u0627\u0644\u0645\u0639\u0627\u064A\u0646\u0629 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645."
      },
      {
        title: "\u062A\u0648\u0635\u064A\u0644 \u0622\u0645\u0646 \u0644\u062C\u0645\u064A\u0639 \u0627\u0644\u0645\u062F\u0646 \u0627\u0644\u0644\u064A\u0628\u064A\u0629",
        body: "\u062A\u063A\u0644\u064A\u0641 \u0645\u062D\u0643\u0645 \u0648\u0634\u062D\u0646 \u0633\u0631\u064A\u0639 \u0645\u0639 \u0631\u0628\u0637 \u0645\u0628\u0627\u0634\u0631 \u0644\u0641\u0648\u0627\u062A\u064A\u0631 \u0627\u0644\u0645\u062A\u062C\u0631 \u0648\u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628."
      }
    ],
    supportPhone: "",
    supportWhatsapp: "",
    supportHours: "\u064A\u0648\u0645\u064A\u0627\u064B \u0645\u0646 10:00 \u0635\u0628\u0627\u062D\u0627\u064B \u062D\u062A\u0649 10:00 \u0645\u0633\u0627\u0621\u064B",
    deliveryFee: 0,
    freeShippingThreshold: 0,
    estimatedDeliveryText: "\u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u062E\u0644\u0627\u0644 24 - 48 \u0633\u0627\u0639\u0629 \u062F\u0627\u062E\u0644 \u0627\u0644\u0645\u062F\u0646 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629",
    enabledCities: [...DEFAULT_LIBYAN_CITIES],
    enabledPaymentMethods: ["wallet", "mypay", "cod"],
    isStoreOpen: true,
    maintenanceMessage: "\u0627\u0644\u0645\u062A\u062C\u0631 \u0645\u063A\u0644\u0642 \u0645\u0624\u0642\u062A\u0627\u064B \u0644\u0644\u062A\u062D\u062F\u064A\u062B \u0648\u0627\u0644\u062C\u0631\u062F\u060C \u0646\u0639\u0648\u062F \u0644\u0644\u0639\u0645\u0644 \u0642\u0631\u064A\u0628\u0627\u064B.",
    updatedAt: 0
  };
}
function sanitizeHexColor(value, fallback) {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) return trimmed.toUpperCase();
  return fallback;
}
function sanitizeStorefrontMediaUrl(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/api/shop/media/") || trimmed.startsWith("/") || /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
    return trimmed.slice(0, 6e5);
  }
  return "";
}
function clampString(val, maxLen, fallback = "") {
  if (typeof val !== "string") return fallback;
  return val.trim().slice(0, maxLen);
}
function sanitizeStorefrontConfig(raw, prev) {
  const base = prev ? { ...createDefaultStorefrontConfig(), ...prev } : createDefaultStorefrontConfig();
  if (!raw || typeof raw !== "object") return base;
  const presetId = raw.themePreset && raw.themePreset in SHOP_THEME_PRESETS ? raw.themePreset : base.themePreset;
  const validSort = raw.defaultSortMode === "price_asc" || raw.defaultSortMode === "price_desc" || raw.defaultSortMode === "in_stock" || raw.defaultSortMode === "featured" ? raw.defaultSortMode : base.defaultSortMode;
  const heroSlides = Array.isArray(raw.heroSlides) ? raw.heroSlides.slice(0, 8).map((s, idx) => ({
    id: clampString(s?.id, 40, `slide-${idx + 1}`),
    badge: clampString(s?.badge, 40, "\u0639\u0631\u0636 \u062E\u0627\u0635"),
    titleTop: clampString(s?.titleTop, 80, "\u0639\u0631\u0648\u0636 \u0627\u0644\u0645\u062A\u062C\u0631"),
    titleGold: clampString(s?.titleGold, 80, ""),
    ctaLabel: clampString(s?.ctaLabel, 32, "\u062A\u0633\u0648\u0642 \u0627\u0644\u0622\u0646"),
    image: sanitizeStorefrontMediaUrl(s?.image),
    filterKeyword: clampString(s?.filterKeyword, 60, ""),
    enabled: s?.enabled !== false
  })).filter((s) => s.titleTop.length > 0 || s.titleGold.length > 0) : base.heroSlides;
  const rawQuickMap = /* @__PURE__ */ new Map();
  for (const item of base.quickServices) rawQuickMap.set(item.key, { ...item });
  if (Array.isArray(raw.quickServices)) {
    for (const q of raw.quickServices) {
      if (q && rawQuickMap.has(q.key)) {
        rawQuickMap.set(q.key, {
          key: q.key,
          label: clampString(q.label, 30, rawQuickMap.get(q.key).label) || rawQuickMap.get(q.key).label,
          enabled: q.enabled !== false
        });
      }
    }
  }
  const warrantyItems = Array.isArray(raw.warrantyItems) ? raw.warrantyItems.slice(0, 6).map((w) => ({
    title: clampString(w?.title, 80),
    body: clampString(w?.body, 280)
  })).filter((w) => w.title.length > 0 || w.body.length > 0) : base.warrantyItems;
  const enabledCities = Array.isArray(raw.enabledCities) ? Array.from(
    new Set(
      raw.enabledCities.map((c) => clampString(c, 40)).filter(Boolean)
    )
  ).slice(0, 30) : base.enabledCities;
  const rawMethods = Array.isArray(raw.enabledPaymentMethods) ? raw.enabledPaymentMethods.filter(
    (m) => m === "wallet" || m === "mypay" || m === "cod"
  ) : base.enabledPaymentMethods;
  const enabledPaymentMethods = rawMethods.length > 0 ? Array.from(new Set(rawMethods)) : ["wallet", "mypay", "cod"];
  const deliveryFeeRaw = Number(raw.deliveryFee ?? base.deliveryFee);
  const freeThresholdRaw = Number(raw.freeShippingThreshold ?? base.freeShippingThreshold);
  const initialCountRaw = Number(raw.initialGridCount ?? base.initialGridCount);
  return {
    storeNameOverride: clampString(raw.storeNameOverride ?? base.storeNameOverride, 80),
    brandBadgeText: clampString(raw.brandBadgeText ?? base.brandBadgeText, 40) || "\u0644\u0644\u0647\u0627\u062A\u0641 \u0627\u0644\u0646\u0642\u0627\u0644",
    storeSubtitleOverride: clampString(raw.storeSubtitleOverride ?? base.storeSubtitleOverride, 120),
    logoUrl: raw.logoUrl !== void 0 ? sanitizeStorefrontMediaUrl(raw.logoUrl) : base.logoUrl,
    announcementEnabled: raw.announcementEnabled !== void 0 ? Boolean(raw.announcementEnabled) : base.announcementEnabled,
    announcementText: clampString(raw.announcementText ?? base.announcementText, 180),
    announcementBgColor: sanitizeHexColor(raw.announcementBgColor, base.announcementBgColor),
    themePreset: presetId,
    primaryColor: sanitizeHexColor(raw.primaryColor, base.primaryColor),
    deepColor: sanitizeHexColor(raw.deepColor, base.deepColor),
    accentColor: sanitizeHexColor(raw.accentColor, base.accentColor),
    goldColor: sanitizeHexColor(raw.goldColor, base.goldColor),
    backgroundColor: sanitizeHexColor(raw.backgroundColor, base.backgroundColor),
    heroSlides: heroSlides.length > 0 ? heroSlides : base.heroSlides,
    promoBannerEnabled: raw.promoBannerEnabled !== void 0 ? Boolean(raw.promoBannerEnabled) : base.promoBannerEnabled,
    promoBannerTitle: clampString(raw.promoBannerTitle ?? base.promoBannerTitle, 60) || "\u062E\u0635\u0648\u0645\u0627\u062A \u0645\u0645\u064A\u0632\u0629",
    promoBannerSubtitle: clampString(raw.promoBannerSubtitle ?? base.promoBannerSubtitle, 120),
    promoBannerCta: clampString(raw.promoBannerCta ?? base.promoBannerCta, 32) || "\u0627\u0633\u062A\u0639\u0631\u0636 \u0627\u0644\u0639\u0631\u0648\u0636",
    showQuickServices: raw.showQuickServices !== void 0 ? Boolean(raw.showQuickServices) : base.showQuickServices,
    quickServices: Array.from(rawQuickMap.values()),
    catalogSectionTitle: clampString(raw.catalogSectionTitle ?? base.catalogSectionTitle, 50) || "\u0623\u062D\u062F\u062B \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A",
    initialGridCount: Number.isFinite(initialCountRaw) && initialCountRaw >= 4 && initialCountRaw <= 100 ? Math.round(initialCountRaw) : base.initialGridCount,
    defaultSortMode: validSort,
    hideOutOfStock: raw.hideOutOfStock !== void 0 ? Boolean(raw.hideOutOfStock) : base.hideOutOfStock,
    showStockBadge: raw.showStockBadge !== void 0 ? Boolean(raw.showStockBadge) : base.showStockBadge,
    categoryOrder: Array.isArray(raw.categoryOrder) ? Array.from(new Set(raw.categoryOrder.map((c) => clampString(c, 50)).filter(Boolean))).slice(0, 40) : base.categoryOrder,
    hiddenCategories: Array.isArray(raw.hiddenCategories) ? Array.from(new Set(raw.hiddenCategories.map((c) => clampString(c, 50)).filter(Boolean))).slice(0, 40) : base.hiddenCategories,
    warrantyTitle: clampString(raw.warrantyTitle ?? base.warrantyTitle, 60) || "\u0636\u0645\u0627\u0646 \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u0648\u0627\u0644\u062C\u0648\u062F\u0629",
    warrantyItems: warrantyItems.length > 0 ? warrantyItems : base.warrantyItems,
    supportPhone: clampString(raw.supportPhone ?? base.supportPhone, 24),
    supportWhatsapp: clampString(raw.supportWhatsapp ?? base.supportWhatsapp, 24),
    supportHours: clampString(raw.supportHours ?? base.supportHours, 80),
    deliveryFee: Number.isFinite(deliveryFeeRaw) && deliveryFeeRaw >= 0 && deliveryFeeRaw <= 5e3 ? Math.round(deliveryFeeRaw * 100) / 100 : base.deliveryFee,
    freeShippingThreshold: Number.isFinite(freeThresholdRaw) && freeThresholdRaw >= 0 && freeThresholdRaw <= 1e5 ? Math.round(freeThresholdRaw * 100) / 100 : base.freeShippingThreshold,
    estimatedDeliveryText: clampString(raw.estimatedDeliveryText ?? base.estimatedDeliveryText, 120),
    enabledCities: enabledCities.length > 0 ? enabledCities : [...DEFAULT_LIBYAN_CITIES],
    enabledPaymentMethods,
    isStoreOpen: raw.isStoreOpen !== void 0 ? Boolean(raw.isStoreOpen) : base.isStoreOpen,
    maintenanceMessage: clampString(raw.maintenanceMessage ?? base.maintenanceMessage, 200) || base.maintenanceMessage,
    updatedAt: typeof raw.updatedAt === "number" && Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now()
  };
}

// src/utils/posEngine.ts
function round2(value) {
  return Number(value.toFixed(2));
}
function formatCurrentDate() {
  const now = /* @__PURE__ */ new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}/${m}/${d}`;
}
function formatCurrentTime() {
  const now = /* @__PURE__ */ new Date();
  let hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const period = hours >= 12 ? "\u0645" : "\u0635";
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, "0")}:${minutes} ${period}`;
}
function resolveProductPriceForQty(product, qty) {
  const tiers = product.priceTiers;
  if (!tiers || tiers.length === 0) return product.price;
  const sorted = [...tiers].sort((a, b) => b.minQty - a.minQty);
  const match = sorted.find((t) => qty >= t.minQty && t.minQty > 0);
  return match ? match.price : product.price;
}
function calculateInvoiceTotals(invoice, taxEnabled = true) {
  const subtotal = invoice.items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  let discountAmount = 0;
  if (invoice.discountType === "percent") {
    discountAmount = Math.min(subtotal, subtotal * Math.max(0, invoice.discountValue) / 100);
  } else {
    discountAmount = Math.min(subtotal, Math.max(0, invoice.discountValue));
  }
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const effectiveTaxRate = taxEnabled ? invoice.taxRate : 0;
  const taxAmount = round2(taxableAmount * effectiveTaxRate);
  const grandTotal = round2(taxableAmount + taxAmount);
  let paidAmount = grandTotal;
  if (invoice.hasCustomPaid) {
    paidAmount = Math.max(0, Math.min(grandTotal, invoice.paidAmount));
  } else if (invoice.paymentMethod === "credit") {
    paidAmount = 0;
  }
  const remainingAmount = round2(Math.max(0, grandTotal - paidAmount));
  return {
    subtotal: round2(subtotal),
    discountAmount: round2(discountAmount),
    taxableAmount: round2(taxableAmount),
    taxAmount,
    grandTotal,
    paidAmount: round2(paidAmount),
    remainingAmount
  };
}
function getDefaultSeedState() {
  return {
    products: structuredClone(INITIAL_PRODUCTS),
    customers: structuredClone(INITIAL_CUSTOMERS),
    suppliers: structuredClone(INITIAL_SUPPLIERS),
    activeInvoice: structuredClone(INITIAL_ACTIVE_INVOICE),
    savedDrafts: [],
    completedInvoices: structuredClone(INITIAL_COMPLETED_INVOICES),
    returns: structuredClone(INITIAL_RETURNS),
    purchases: structuredClone(INITIAL_PURCHASES),
    damagedRecords: structuredClone(INITIAL_DAMAGED),
    vouchers: structuredClone(INITIAL_VOUCHERS),
    eodClosings: structuredClone(INITIAL_EOD_CLOSINGS),
    users: structuredClone(INITIAL_USERS),
    notifications: structuredClone(INITIAL_NOTIFICATIONS),
    settings: structuredClone(INITIAL_SETTINGS),
    nextInvoiceSeq: 126
  };
}
function calculateFinancialSummary(state) {
  let grossSales = 0;
  let totalDiscounts = 0;
  let grossTax = 0;
  let cogs = 0;
  let cashSalesPaid = 0;
  let bankCardSalesPaid = 0;
  for (const inv of state.completedInvoices) {
    const t = calculateInvoiceTotals(inv, state.settings.taxEnabled);
    grossSales += t.grandTotal;
    totalDiscounts += t.discountAmount;
    grossTax += t.taxAmount;
    for (const item of inv.items) {
      const prod = state.products.find((p) => p.id === item.productId);
      const unitCost = item.costPrice ?? prod?.costPrice ?? item.unitPrice * 0.65;
      cogs += unitCost * item.quantity;
    }
    if (inv.paymentMethod === "cash") {
      cashSalesPaid += t.paidAmount;
    } else if (inv.paymentMethod === "bank" || inv.paymentMethod === "card") {
      bankCardSalesPaid += t.paidAmount;
    } else if (inv.paymentMethod === "credit") {
      cashSalesPaid += t.paidAmount;
    }
  }
  let totalReturns = 0;
  let returnedTax = 0;
  let returnedCost = 0;
  let cashRefunds = 0;
  for (const ret of state.returns) {
    totalReturns += ret.refundTotal;
    cashRefunds += ret.cashRefunded ?? ret.refundTotal;
    if (ret.taxRefunded !== void 0) {
      returnedTax += ret.taxRefunded;
    } else if (state.settings.taxEnabled && state.settings.taxRate > 0) {
      returnedTax += ret.refundTotal - ret.refundTotal / (1 + state.settings.taxRate);
    }
    for (const ri of ret.items) {
      const prod = state.products.find((p) => p.id === ri.productId);
      const unitCost = ri.costPrice ?? prod?.costPrice ?? ri.unitPrice * 0.65;
      returnedCost += unitCost * ri.quantity;
    }
  }
  const totalTax = Math.max(0, round2(grossTax - returnedTax));
  const netSales = Math.max(0, round2(grossSales - totalReturns));
  const netSalesExTax = Math.max(0, round2(netSales - totalTax));
  const netCogs = Math.max(0, round2(cogs - returnedCost));
  const grossProfit = round2(netSalesExTax - netCogs);
  const totalExpenses = round2(
    state.vouchers.filter((v) => v.type === "expense").reduce((s, v) => s + v.amount, 0)
  );
  const totalDamagedLoss = round2(
    state.damagedRecords.reduce((s, d) => s + d.totalLoss, 0)
  );
  const totalReceipts = round2(
    state.vouchers.filter((v) => v.type === "receipt").reduce((s, v) => s + v.amount, 0)
  );
  const totalPaymentsOut = round2(
    state.vouchers.filter((v) => v.type === "payment").reduce((s, v) => s + v.amount, 0)
  );
  const totalWithdrawals = round2(
    state.vouchers.filter((v) => v.type === "withdrawal").reduce((s, v) => s + v.amount, 0)
  );
  const totalBankWithdrawals = round2(
    state.vouchers.filter((v) => v.type === "bank_withdrawal").reduce((s, v) => s + v.amount, 0)
  );
  const netProfit = round2(grossProfit - totalExpenses - totalDamagedLoss);
  const profitMargin = netSalesExTax > 0 ? netProfit / netSalesExTax * 100 : 0;
  const cashPurchasesPaid = round2(
    state.purchases.filter((p) => p.withdrawFromCash).reduce((s, p) => s + (p.isReturn ? -p.paidAmount : p.paidAmount), 0)
  );
  const cashDrawerBalance = round2(
    state.settings.openingCash + cashSalesPaid + totalReceipts - cashRefunds - totalExpenses - totalPaymentsOut - totalWithdrawals - totalBankWithdrawals - cashPurchasesPaid
  );
  const totalReceivables = round2(state.customers.reduce((s, c) => s + c.balance, 0));
  const totalPayables = round2(state.suppliers.reduce((s, sup) => s + sup.balance, 0));
  const totalPurchasesCost = round2(
    state.purchases.reduce((s, p) => s + (p.isReturn ? -p.totalCost : p.totalCost), 0)
  );
  const inventoryValuation = round2(
    state.products.reduce((s, p) => s + Math.max(0, p.stock) * p.costPrice, 0)
  );
  return {
    grossSales: round2(grossSales),
    totalDiscounts: round2(totalDiscounts),
    totalTax,
    totalReturns: round2(totalReturns),
    cashRefunds: round2(cashRefunds),
    netSales,
    netSalesExTax,
    netCogs,
    grossProfit,
    totalExpenses,
    totalDamagedLoss,
    netProfit,
    profitMargin,
    cashSalesPaid: round2(cashSalesPaid),
    bankCardSalesPaid: round2(bankCardSalesPaid),
    totalReceipts,
    totalPaymentsOut,
    totalWithdrawals,
    totalBankWithdrawals,
    cashPurchasesPaid,
    cashDrawerBalance,
    totalReceivables,
    totalPayables,
    totalPurchasesCost,
    inventoryValuation
  };
}
function createBlankInvoice(seq, taxRate) {
  return {
    id: `inv-${seq}-${Date.now()}`,
    number: `#${String(seq).padStart(6, "0")}`,
    date: formatCurrentDate(),
    time: formatCurrentTime(),
    customerId: null,
    customerName: null,
    items: [],
    discountType: "fixed",
    discountValue: 0,
    taxRate,
    paymentMethod: "cash",
    paidAmount: 0,
    hasCustomPaid: false,
    status: "draft",
    createdAt: Date.now()
  };
}
var ROLE_PERMISSION_PRESETS = {
  admin: {
    label: "\u0645\u062F\u064A\u0631 \u0639\u0627\u0645",
    roleTitle: "\u0645\u062F\u064A\u0631 \u0646\u0642\u0637\u0629 \u0627\u0644\u0628\u064A\u0639",
    permissions: {
      canOverridePrice: true,
      canNegativeStock: false,
      canGiveDiscount: true,
      canProcessReturns: true,
      canViewHomeDashboard: true,
      canViewProfits: true,
      canViewFinancials: true,
      canManageInventory: true,
      canManagePurchases: true,
      canManageUsers: true,
      canManageSettings: true
    }
  },
  supervisor: {
    label: "\u0645\u0634\u0631\u0641 \u0645\u0628\u064A\u0639\u0627\u062A",
    roleTitle: "\u0645\u0634\u0631\u0641 \u0635\u0627\u0644\u0629 \u0648\u0645\u0628\u064A\u0639\u0627\u062A",
    permissions: {
      canOverridePrice: true,
      canNegativeStock: false,
      canGiveDiscount: true,
      canProcessReturns: true,
      canViewHomeDashboard: true,
      canViewProfits: false,
      canViewFinancials: true,
      canManageInventory: true,
      canManagePurchases: true,
      canManageUsers: false,
      canManageSettings: false
    }
  },
  cashier: {
    label: "\u0643\u0627\u0634\u064A\u0631 \u0645\u0628\u064A\u0639\u0627\u062A",
    roleTitle: "\u0643\u0627\u0634\u064A\u0631 \u0645\u0628\u064A\u0639\u0627\u062A",
    permissions: {
      canOverridePrice: false,
      canNegativeStock: false,
      canGiveDiscount: true,
      canProcessReturns: false,
      canViewHomeDashboard: true,
      canViewProfits: false,
      canViewFinancials: false,
      canManageInventory: false,
      canManagePurchases: false,
      canManageUsers: false,
      canManageSettings: false
    }
  },
  storekeeper: {
    label: "\u0623\u0645\u064A\u0646 \u0645\u062E\u0632\u0646",
    roleTitle: "\u0623\u0645\u064A\u0646 \u0645\u062E\u0632\u0646 \u0648\u0645\u0634\u062A\u0631\u064A\u0627\u062A",
    permissions: {
      canOverridePrice: false,
      canNegativeStock: false,
      canGiveDiscount: false,
      canProcessReturns: false,
      canViewHomeDashboard: false,
      canViewProfits: false,
      canViewFinancials: false,
      canManageInventory: true,
      canManagePurchases: true,
      canManageUsers: false,
      canManageSettings: false
    }
  }
};
function normalizeUserPermissions(user) {
  const looksAdmin = user.id === "usr-1" || user.role.includes("\u0645\u062F\u064A\u0631");
  const fallback = looksAdmin ? ROLE_PERMISSION_PRESETS.admin.permissions : ROLE_PERMISSION_PRESETS.cashier.permissions;
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    pin: user.pin,
    active: user.active,
    canOverridePrice: user.canOverridePrice ?? fallback.canOverridePrice,
    canNegativeStock: user.canNegativeStock ?? fallback.canNegativeStock,
    canGiveDiscount: user.canGiveDiscount ?? fallback.canGiveDiscount,
    canProcessReturns: user.canProcessReturns ?? fallback.canProcessReturns,
    canViewHomeDashboard: user.canViewHomeDashboard ?? fallback.canViewHomeDashboard,
    canViewProfits: user.canViewProfits ?? fallback.canViewProfits,
    canViewFinancials: user.canViewFinancials ?? fallback.canViewFinancials,
    canManageInventory: user.canManageInventory ?? fallback.canManageInventory,
    canManagePurchases: user.canManagePurchases ?? fallback.canManagePurchases,
    canManageUsers: user.canManageUsers ?? fallback.canManageUsers,
    canManageSettings: user.canManageSettings ?? fallback.canManageSettings
  };
}
function syncSettingsWithActiveUser(settings, user) {
  const normalized = normalizeUserPermissions(user);
  return {
    ...settings,
    cashierName: normalized.name,
    cashierRole: normalized.role,
    allowPriceOverride: normalized.canOverridePrice,
    allowNegativeStock: normalized.canNegativeStock,
    allowDiscount: normalized.canGiveDiscount,
    allowReturns: normalized.canProcessReturns,
    canViewHomeDashboard: normalized.canViewHomeDashboard,
    canViewProfits: normalized.canViewProfits,
    canViewFinancials: normalized.canViewFinancials,
    canManageInventory: normalized.canManageInventory,
    canManagePurchases: normalized.canManagePurchases,
    canManageUsers: normalized.canManageUsers,
    canManageSettings: normalized.canManageSettings
  };
}

// src/utils/supabaseClient.ts
import { createClient } from "@supabase/supabase-js";
function readEnv(key) {
  try {
    const viteEnv = import.meta.env;
    if (viteEnv && typeof viteEnv[key] === "string") {
      return viteEnv[key].trim();
    }
  } catch {
  }
  if (typeof process !== "undefined" && process.env && typeof process.env[key] === "string") {
    return process.env[key].trim();
  }
  return "";
}
var SUPABASE_URL = readEnv("VITE_SUPABASE_URL") || readEnv("SUPABASE_URL");
var SUPABASE_ANON_KEY = readEnv("VITE_SUPABASE_ANON_KEY") || readEnv("SUPABASE_ANON_KEY");
var CONFIGURED_STORE_ID = readEnv("VITE_SUPABASE_STORE_ID") || readEnv("SUPABASE_STORE_ID") || "default-store";
function isValidHttpUrl(url) {
  if (!url || url.includes("YOUR_PROJECT_ID")) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
var isSupabaseConfigured = isValidHttpUrl(SUPABASE_URL) && Boolean(SUPABASE_ANON_KEY) && !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE_ANON_KEY");
var cachedClient = null;
var cachedServerClient = null;
function getSupabaseClient() {
  if (!isSupabaseConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      },
      realtime: {
        params: {
          eventsPerSecond: 10
        }
      }
    });
  }
  return cachedClient;
}
function getServerSupabaseClient() {
  if (typeof window !== "undefined") return getSupabaseClient();
  if (!isValidHttpUrl(SUPABASE_URL)) return null;
  const serviceKey = readEnv("SUPABASE_SERVICE_ROLE_KEY");
  const key = serviceKey || SUPABASE_ANON_KEY;
  if (!key || key.includes("YOUR_SUPABASE_ANON_KEY")) return null;
  if (!cachedServerClient) {
    cachedServerClient = createClient(SUPABASE_URL, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });
  }
  return cachedServerClient;
}
function getStoreId() {
  return CONFIGURED_STORE_ID;
}
var memoryDeviceId = null;
function getDeviceClientId() {
  if (memoryDeviceId) return memoryDeviceId;
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const existing = window.sessionStorage.getItem("alamira_device_client_id");
      if (existing) {
        memoryDeviceId = existing;
        return existing;
      }
      const created = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem("alamira_device_client_id", created);
      memoryDeviceId = created;
      return created;
    }
  } catch {
  }
  memoryDeviceId = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return memoryDeviceId;
}

// src/utils/supabaseSync.ts
function toNum(v, fallback = 0) {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function toOptNum(v) {
  if (v === null || v === void 0 || v === "") return void 0;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : void 0;
}
function toBool(v, fallback = false) {
  if (typeof v === "boolean") return v;
  return fallback;
}
function toStr(v, fallback = "") {
  return typeof v === "string" ? v : fallback;
}
function mapStateToSupabaseRows(state, storeId = getStoreId(), deviceId = getDeviceClientId()) {
  const s = state.settings;
  const settingsRow = {
    store_id: storeId,
    store_name: s.storeName,
    store_subtitle: s.storeSubtitle,
    store_phone: s.storePhone ?? "",
    store_address: s.storeAddress ?? "",
    invoice_footer_note: s.invoiceFooterNote ?? "",
    cashier_name: s.cashierName,
    cashier_role: s.cashierRole,
    is_online: s.isOnline,
    allow_negative_stock: s.allowNegativeStock,
    allow_price_override: s.allowPriceOverride,
    allow_discount: s.allowDiscount,
    allow_returns: s.allowReturns,
    can_view_home_dashboard: s.canViewHomeDashboard,
    can_view_profits: s.canViewProfits,
    can_view_financials: s.canViewFinancials,
    can_manage_inventory: s.canManageInventory,
    can_manage_purchases: s.canManagePurchases,
    can_manage_users: s.canManageUsers,
    can_manage_settings: s.canManageSettings,
    tax_enabled: s.taxEnabled,
    tax_rate: s.taxRate,
    opening_cash: s.openingCash,
    sound_alerts: s.soundAlerts ?? true,
    push_notifications: s.pushNotifications ?? false,
    printer_paper_width: s.printerPaperWidth ?? "80mm",
    auto_print_on_sale: s.autoPrintOnSale ?? false,
    open_cash_drawer_on_print: s.openCashDrawerOnPrint ?? true,
    scanner_beep_enabled: s.scannerBeepEnabled ?? true,
    next_invoice_seq: state.nextInvoiceSeq,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  };
  const usersRows = state.users.map((u) => {
    const nu = normalizeUserPermissions(u);
    return {
      store_id: storeId,
      id: nu.id,
      name: nu.name,
      role: nu.role,
      pin: nu.pin,
      active: nu.active,
      can_override_price: nu.canOverridePrice,
      can_negative_stock: nu.canNegativeStock,
      can_give_discount: nu.canGiveDiscount,
      can_process_returns: nu.canProcessReturns,
      can_view_home_dashboard: nu.canViewHomeDashboard,
      can_view_profits: nu.canViewProfits,
      can_view_financials: nu.canViewFinancials,
      can_manage_inventory: nu.canManageInventory,
      can_manage_purchases: nu.canManagePurchases,
      can_manage_users: nu.canManageUsers,
      can_manage_settings: nu.canManageSettings,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
  });
  const productsRows = state.products.map((p) => ({
    store_id: storeId,
    id: p.id,
    name: p.name,
    category: p.category,
    company: p.company ?? "",
    item_type: p.itemType ?? "goods",
    sku: p.sku,
    barcode: p.barcode,
    extra_barcodes: p.extraBarcodes ?? [],
    hidden: Boolean(p.hidden),
    price: p.price,
    wholesale_price: p.wholesalePrice ?? null,
    min_price: p.minPrice ?? null,
    cost_price: p.costPrice,
    last_cost: p.lastCost ?? null,
    avg_cost: p.avgCost ?? null,
    stock: p.stock,
    location: p.location ?? "",
    expiry_date: p.expiryDate ?? "",
    price_tiers: p.priceTiers ?? [],
    image: p.image ?? "",
    is_shortcut: Boolean(p.isShortcut),
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  }));
  const customersRows = state.customers.map((c) => ({
    store_id: storeId,
    id: c.id,
    name: c.name,
    phone: c.phone,
    city: c.city ?? "",
    balance: c.balance,
    total_purchases: c.totalPurchases,
    created_at: c.createdAt,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  }));
  const suppliersRows = state.suppliers.map((sup) => ({
    store_id: storeId,
    id: sup.id,
    name: sup.name,
    phone: sup.phone,
    balance: sup.balance,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  }));
  const allInvoices = [...state.savedDrafts, ...state.completedInvoices];
  const invoicesRows = allInvoices.map((inv) => ({
    store_id: storeId,
    id: inv.id,
    number: inv.number,
    date: inv.date,
    time: inv.time,
    customer_id: inv.customerId,
    customer_name: inv.customerName,
    items: inv.items,
    discount_type: inv.discountType,
    discount_value: inv.discountValue,
    tax_rate: inv.taxRate,
    payment_method: inv.paymentMethod,
    paid_amount: inv.paidAmount,
    has_custom_paid: inv.hasCustomPaid,
    status: inv.status,
    notes: inv.notes ?? "",
    created_at: inv.createdAt,
    completed_at: inv.completedAt ?? null,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  }));
  const returnsRows = state.returns.map((r) => ({
    store_id: storeId,
    id: r.id,
    invoice_id: r.invoiceId ?? null,
    invoice_number: r.invoiceNumber,
    customer_id: r.customerId ?? null,
    date: r.date,
    time: r.time,
    items: r.items,
    refund_total: r.refundTotal,
    tax_refunded: r.taxRefunded ?? null,
    cash_refunded: r.cashRefunded ?? null,
    credit_reduced: r.creditReduced ?? null,
    reason: r.reason,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  }));
  const purchasesRows = state.purchases.map((pur) => ({
    store_id: storeId,
    id: pur.id,
    number: pur.number,
    order_number: pur.orderNumber ?? null,
    supplier_id: pur.supplierId ?? null,
    supplier_name: pur.supplierName,
    supplier_ref: pur.supplierRef ?? "",
    date: pur.date,
    time: pur.time,
    items: pur.items,
    total_cost: pur.totalCost,
    paid_amount: pur.paidAmount,
    withdraw_from_cash: pur.withdrawFromCash ?? true,
    is_paid: pur.isPaid ?? true,
    is_return: pur.isReturn ?? false,
    notes: pur.notes ?? "",
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  }));
  const damagedRows = state.damagedRecords.map((d) => ({
    store_id: storeId,
    id: d.id,
    number: d.number,
    date: d.date,
    time: d.time,
    product_id: d.productId,
    product_name: d.productName,
    quantity: d.quantity,
    unit_cost: d.unitCost,
    total_loss: d.totalLoss,
    reason: d.reason,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  }));
  const vouchersRows = state.vouchers.map((v) => ({
    store_id: storeId,
    id: v.id,
    number: v.number,
    type: v.type,
    amount: v.amount,
    party_name: v.partyName,
    customer_id: v.customerId ?? null,
    supplier_id: v.supplierId ?? null,
    note: v.note,
    date: v.date,
    time: v.time,
    created_at: v.createdAt,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  }));
  const eodRows = state.eodClosings.map((e) => ({
    store_id: storeId,
    id: e.id,
    number: e.number,
    date: e.date,
    time: e.time,
    cashier_name: e.cashierName,
    expected_cash: e.expectedCash,
    actual_cash: e.actualCash,
    variance: e.variance,
    net_sales: e.netSales,
    net_profit: e.netProfit,
    notes: e.notes,
    created_at: e.createdAt,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  }));
  const notificationsRows = state.notifications.slice(0, 80).map((n) => ({
    store_id: storeId,
    id: n.id,
    title: n.title,
    message: n.message,
    time: n.time,
    read: n.read,
    type: n.type,
    priority: n.priority ?? "info",
    action_section: n.actionSection ?? null,
    action_label: n.actionLabel ?? null,
    created_at: n.createdAt ?? 0
  }));
  const syncMetaRow = {
    store_id: storeId,
    active_invoice: state.activeInvoice,
    last_device_id: deviceId,
    revision: Date.now(),
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  };
  return {
    settingsRow,
    usersRows,
    productsRows,
    customersRows,
    suppliersRows,
    invoicesRows,
    returnsRows,
    purchasesRows,
    damagedRows,
    vouchersRows,
    eodRows,
    notificationsRows,
    syncMetaRow
  };
}
function mapSupabaseRowsToState(fetched, fallbackBase = getDefaultSeedState()) {
  const sr = fetched.settingsRow;
  const users = fetched.usersRows.length > 0 ? fetched.usersRows.map(
    (u) => normalizeUserPermissions({
      id: toStr(u.id),
      name: toStr(u.name),
      role: toStr(u.role),
      pin: toStr(u.pin),
      active: toBool(u.active, true),
      canOverridePrice: toBool(u.can_override_price, false),
      canNegativeStock: toBool(u.can_negative_stock, false),
      canGiveDiscount: toBool(u.can_give_discount, true),
      canProcessReturns: toBool(u.can_process_returns, false),
      canViewHomeDashboard: toBool(u.can_view_home_dashboard, true),
      canViewProfits: toBool(u.can_view_profits, false),
      canViewFinancials: toBool(u.can_view_financials, false),
      canManageInventory: toBool(u.can_manage_inventory, false),
      canManagePurchases: toBool(u.can_manage_purchases, false),
      canManageUsers: toBool(u.can_manage_users, false),
      canManageSettings: toBool(u.can_manage_settings, false)
    })
  ) : fallbackBase.users;
  const baseSettings = sr ? {
    storeName: toStr(sr.store_name, fallbackBase.settings.storeName),
    storeSubtitle: toStr(sr.store_subtitle, fallbackBase.settings.storeSubtitle),
    storePhone: toStr(sr.store_phone, fallbackBase.settings.storePhone ?? ""),
    storeAddress: toStr(sr.store_address, fallbackBase.settings.storeAddress ?? ""),
    invoiceFooterNote: toStr(
      sr.invoice_footer_note,
      fallbackBase.settings.invoiceFooterNote ?? ""
    ),
    cashierName: toStr(sr.cashier_name, fallbackBase.settings.cashierName),
    cashierRole: toStr(sr.cashier_role, fallbackBase.settings.cashierRole),
    isOnline: toBool(sr.is_online, true),
    allowNegativeStock: toBool(sr.allow_negative_stock, false),
    allowPriceOverride: toBool(sr.allow_price_override, true),
    allowDiscount: toBool(sr.allow_discount, true),
    allowReturns: toBool(sr.allow_returns, true),
    canViewHomeDashboard: toBool(sr.can_view_home_dashboard, true),
    canViewProfits: toBool(sr.can_view_profits, true),
    canViewFinancials: toBool(sr.can_view_financials, true),
    canManageInventory: toBool(sr.can_manage_inventory, true),
    canManagePurchases: toBool(sr.can_manage_purchases, true),
    canManageUsers: toBool(sr.can_manage_users, true),
    canManageSettings: toBool(sr.can_manage_settings, true),
    taxEnabled: toBool(sr.tax_enabled, true),
    taxRate: toNum(sr.tax_rate, 0.15),
    openingCash: toNum(sr.opening_cash, fallbackBase.settings.openingCash),
    soundAlerts: toBool(sr.sound_alerts, true),
    pushNotifications: toBool(sr.push_notifications, false),
    printerPaperWidth: sr.printer_paper_width === "58mm" ? "58mm" : "80mm",
    autoPrintOnSale: toBool(sr.auto_print_on_sale, false),
    openCashDrawerOnPrint: toBool(sr.open_cash_drawer_on_print, true),
    scannerBeepEnabled: toBool(sr.scanner_beep_enabled, true)
  } : fallbackBase.settings;
  const activeUser = users.find((u) => u.active) ?? users[0];
  const settings = activeUser ? syncSettingsWithActiveUser(baseSettings, activeUser) : baseSettings;
  const products = fetched.productsRows.map((p) => ({
    id: toStr(p.id),
    name: toStr(p.name),
    category: toStr(p.category, "\u0639\u0627\u0645"),
    company: toStr(p.company) || void 0,
    itemType: toStr(p.item_type, "goods") || "goods",
    sku: toStr(p.sku),
    barcode: toStr(p.barcode),
    extraBarcodes: Array.isArray(p.extra_barcodes) ? p.extra_barcodes : void 0,
    hidden: toBool(p.hidden, false),
    price: toNum(p.price),
    wholesalePrice: toOptNum(p.wholesale_price),
    minPrice: toOptNum(p.min_price),
    costPrice: toNum(p.cost_price),
    lastCost: toOptNum(p.last_cost),
    avgCost: toOptNum(p.avg_cost),
    stock: Math.trunc(toNum(p.stock)),
    location: toStr(p.location) || void 0,
    expiryDate: toStr(p.expiry_date) || void 0,
    priceTiers: Array.isArray(p.price_tiers) ? p.price_tiers : void 0,
    image: toStr(p.image) || void 0,
    isShortcut: toBool(p.is_shortcut, false)
  }));
  const customers = fetched.customersRows.map((c) => ({
    id: toStr(c.id),
    name: toStr(c.name),
    phone: toStr(c.phone),
    city: toStr(c.city) || void 0,
    balance: toNum(c.balance),
    totalPurchases: toNum(c.total_purchases),
    createdAt: toStr(c.created_at)
  }));
  const suppliers = fetched.suppliersRows.map((s) => ({
    id: toStr(s.id),
    name: toStr(s.name),
    phone: toStr(s.phone),
    balance: toNum(s.balance)
  }));
  const allInvoices = fetched.invoicesRows.map((inv) => ({
    id: toStr(inv.id),
    number: toStr(inv.number),
    date: toStr(inv.date),
    time: toStr(inv.time),
    customerId: inv.customer_id ? toStr(inv.customer_id) : null,
    customerName: inv.customer_name ? toStr(inv.customer_name) : null,
    items: Array.isArray(inv.items) ? inv.items : [],
    discountType: toStr(inv.discount_type, "fixed") || "fixed",
    discountValue: toNum(inv.discount_value),
    taxRate: toNum(inv.tax_rate, settings.taxRate),
    paymentMethod: toStr(inv.payment_method, "cash") || "cash",
    paidAmount: toNum(inv.paid_amount),
    hasCustomPaid: toBool(inv.has_custom_paid, false),
    status: toStr(inv.status, "completed") || "completed",
    notes: toStr(inv.notes) || void 0,
    createdAt: toNum(inv.created_at),
    completedAt: toOptNum(inv.completed_at)
  }));
  allInvoices.sort((a, b) => b.createdAt - a.createdAt);
  const savedDrafts = allInvoices.filter((i) => i.status === "saved" || i.status === "draft");
  const completedInvoices = allInvoices.filter(
    (i) => i.status === "completed" || i.status === "returned"
  );
  const returns = fetched.returnsRows.map((r) => ({
    id: toStr(r.id),
    invoiceId: r.invoice_id ? toStr(r.invoice_id) : void 0,
    invoiceNumber: toStr(r.invoice_number),
    customerId: r.customer_id ? toStr(r.customer_id) : void 0,
    date: toStr(r.date),
    time: toStr(r.time),
    items: Array.isArray(r.items) ? r.items : [],
    refundTotal: toNum(r.refund_total),
    taxRefunded: toOptNum(r.tax_refunded),
    cashRefunded: toOptNum(r.cash_refunded),
    creditReduced: toOptNum(r.credit_reduced),
    reason: toStr(r.reason)
  }));
  const purchases = fetched.purchasesRows.map((p) => ({
    id: toStr(p.id),
    number: toStr(p.number),
    orderNumber: toOptNum(p.order_number),
    supplierId: p.supplier_id ? toStr(p.supplier_id) : void 0,
    supplierName: toStr(p.supplier_name),
    supplierRef: toStr(p.supplier_ref) || void 0,
    date: toStr(p.date),
    time: toStr(p.time),
    items: Array.isArray(p.items) ? p.items : [],
    totalCost: toNum(p.total_cost),
    paidAmount: toNum(p.paid_amount),
    withdrawFromCash: toBool(p.withdraw_from_cash, true),
    isPaid: toBool(p.is_paid, true),
    isReturn: toBool(p.is_return, false),
    notes: toStr(p.notes) || void 0
  }));
  const damagedRecords = fetched.damagedRows.map((d) => ({
    id: toStr(d.id),
    number: toStr(d.number),
    date: toStr(d.date),
    time: toStr(d.time),
    productId: toStr(d.product_id),
    productName: toStr(d.product_name),
    quantity: Math.trunc(toNum(d.quantity)),
    unitCost: toNum(d.unit_cost),
    totalLoss: toNum(d.total_loss),
    reason: toStr(d.reason)
  }));
  const vouchers = fetched.vouchersRows.map((v) => ({
    id: toStr(v.id),
    number: toStr(v.number),
    type: toStr(v.type),
    amount: toNum(v.amount),
    partyName: toStr(v.party_name),
    customerId: v.customer_id ? toStr(v.customer_id) : void 0,
    supplierId: v.supplier_id ? toStr(v.supplier_id) : void 0,
    note: toStr(v.note),
    date: toStr(v.date),
    time: toStr(v.time),
    createdAt: toNum(v.created_at)
  })).sort((a, b) => b.createdAt - a.createdAt);
  const eodClosings = fetched.eodRows.map((e) => ({
    id: toStr(e.id),
    number: toStr(e.number),
    date: toStr(e.date),
    time: toStr(e.time),
    cashierName: toStr(e.cashier_name),
    expectedCash: toNum(e.expected_cash),
    actualCash: toNum(e.actual_cash),
    variance: toNum(e.variance),
    netSales: toNum(e.net_sales),
    netProfit: toNum(e.net_profit),
    notes: toStr(e.notes),
    createdAt: toNum(e.created_at)
  })).sort((a, b) => b.createdAt - a.createdAt);
  const notifications = fetched.notificationsRows.map((n) => ({
    id: toStr(n.id),
    title: toStr(n.title),
    message: toStr(n.message),
    time: toStr(n.time),
    read: toBool(n.read, false),
    type: toStr(n.type, "system") || "system",
    priority: toStr(n.priority, "info") || "info",
    actionSection: toStr(n.action_section) || void 0,
    actionLabel: toStr(n.action_label) || void 0,
    createdAt: toOptNum(n.created_at)
  })).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  const nextInvoiceSeq = sr ? Math.max(1, Math.trunc(toNum(sr.next_invoice_seq, fallbackBase.nextInvoiceSeq))) : fallbackBase.nextInvoiceSeq;
  const metaActiveInv = fetched.syncMetaRow?.active_invoice;
  const activeInvoice = metaActiveInv && Array.isArray(metaActiveInv.items) ? metaActiveInv : createBlankInvoice(nextInvoiceSeq, settings.taxRate);
  return {
    products,
    customers,
    suppliers,
    activeInvoice,
    savedDrafts,
    completedInvoices,
    returns,
    purchases,
    damagedRecords,
    vouchers,
    eodClosings,
    users,
    notifications,
    settings,
    nextInvoiceSeq
  };
}
async function fetchAllTablesRaw(storeId) {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Supabase client is not configured");
  }
  const [
    settingsRes,
    usersRes,
    productsRes,
    customersRes,
    suppliersRes,
    invoicesRes,
    returnsRes,
    purchasesRes,
    damagedRes,
    vouchersRes,
    eodRes,
    notifsRes,
    metaRes
  ] = await Promise.all([
    client.from("pos_settings").select("*").eq("store_id", storeId).maybeSingle(),
    client.from("pos_users").select("*").eq("store_id", storeId),
    client.from("pos_products").select("*").eq("store_id", storeId),
    client.from("pos_customers").select("*").eq("store_id", storeId),
    client.from("pos_suppliers").select("*").eq("store_id", storeId),
    client.from("pos_invoices").select("*").eq("store_id", storeId),
    client.from("pos_returns").select("*").eq("store_id", storeId),
    client.from("pos_purchases").select("*").eq("store_id", storeId),
    client.from("pos_damaged_records").select("*").eq("store_id", storeId),
    client.from("pos_vouchers").select("*").eq("store_id", storeId),
    client.from("pos_eod_closings").select("*").eq("store_id", storeId),
    client.from("pos_notifications").select("*").eq("store_id", storeId).order("created_at", { ascending: false }).limit(80),
    client.from("pos_sync_meta").select("*").eq("store_id", storeId).maybeSingle()
  ]);
  const errors = [
    settingsRes.error,
    usersRes.error,
    productsRes.error,
    customersRes.error,
    suppliersRes.error,
    invoicesRes.error,
    returnsRes.error,
    purchasesRes.error,
    damagedRes.error,
    vouchersRes.error,
    eodRes.error,
    notifsRes.error,
    metaRes.error
  ].filter(Boolean);
  if (errors.length > 0) {
    throw new Error(errors[0]?.message || "\u0641\u0634\u0644 \u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u062C\u062F\u0627\u0648\u0644 \u0645\u0646 Supabase");
  }
  return {
    settingsRow: settingsRes.data ?? null,
    usersRows: usersRes.data ?? [],
    productsRows: productsRes.data ?? [],
    customersRows: customersRes.data ?? [],
    suppliersRows: suppliersRes.data ?? [],
    invoicesRows: invoicesRes.data ?? [],
    returnsRows: returnsRes.data ?? [],
    purchasesRows: purchasesRes.data ?? [],
    damagedRows: damagedRes.data ?? [],
    vouchersRows: vouchersRes.data ?? [],
    eodRows: eodRes.data ?? [],
    notificationsRows: notifsRes.data ?? [],
    syncMetaRow: metaRes.data ?? null
  };
}
async function syncTableCollection(table, storeId, rows, prevIds, nextIds) {
  const client = getSupabaseClient();
  if (!client) return;
  const nextSet = new Set(nextIds);
  const removedIds = prevIds.filter((id) => !nextSet.has(id));
  if (removedIds.length > 0) {
    const { error: delErr } = await client.from(table).delete().eq("store_id", storeId).in("id", removedIds);
    if (delErr) throw new Error(`${table} delete: ${delErr.message}`);
  }
  if (rows.length > 0) {
    const { error: upErr } = await client.from(table).upsert(rows, { onConflict: "store_id,id" });
    if (upErr) throw new Error(`${table} upsert: ${upErr.message}`);
  }
}
async function upsertFullStateToSupabase(state) {
  const client = getSupabaseClient();
  if (!client) return;
  const storeId = getStoreId();
  const mapped = mapStateToSupabaseRows(state, storeId, getDeviceClientId());
  const { error: setErr } = await client.from("pos_settings").upsert(mapped.settingsRow, { onConflict: "store_id" });
  if (setErr) throw new Error(`pos_settings: ${setErr.message}`);
  const tableJobs = [
    syncTableCollection("pos_users", storeId, mapped.usersRows, [], state.users.map((u) => u.id)),
    syncTableCollection(
      "pos_products",
      storeId,
      mapped.productsRows,
      [],
      state.products.map((p) => p.id)
    ),
    syncTableCollection(
      "pos_customers",
      storeId,
      mapped.customersRows,
      [],
      state.customers.map((c) => c.id)
    ),
    syncTableCollection(
      "pos_suppliers",
      storeId,
      mapped.suppliersRows,
      [],
      state.suppliers.map((s) => s.id)
    ),
    syncTableCollection(
      "pos_invoices",
      storeId,
      mapped.invoicesRows,
      [],
      [...state.savedDrafts, ...state.completedInvoices].map((i) => i.id)
    ),
    syncTableCollection(
      "pos_returns",
      storeId,
      mapped.returnsRows,
      [],
      state.returns.map((r) => r.id)
    ),
    syncTableCollection(
      "pos_purchases",
      storeId,
      mapped.purchasesRows,
      [],
      state.purchases.map((p) => p.id)
    ),
    syncTableCollection(
      "pos_damaged_records",
      storeId,
      mapped.damagedRows,
      [],
      state.damagedRecords.map((d) => d.id)
    ),
    syncTableCollection(
      "pos_vouchers",
      storeId,
      mapped.vouchersRows,
      [],
      state.vouchers.map((v) => v.id)
    ),
    syncTableCollection(
      "pos_eod_closings",
      storeId,
      mapped.eodRows,
      [],
      state.eodClosings.map((e) => e.id)
    ),
    syncTableCollection(
      "pos_notifications",
      storeId,
      mapped.notificationsRows,
      [],
      state.notifications.slice(0, 80).map((n) => n.id)
    )
  ];
  await Promise.all(tableJobs);
  const { error: metaErr } = await client.from("pos_sync_meta").upsert(mapped.syncMetaRow, { onConflict: "store_id" });
  if (metaErr) throw new Error(`pos_sync_meta: ${metaErr.message}`);
}
async function hydrateFromSupabase(localFallback) {
  const storeId = getStoreId();
  const fetched = await fetchAllTablesRaw(storeId);
  const isBrandNewStore = !fetched.settingsRow && fetched.productsRows.length === 0 && fetched.usersRows.length === 0;
  if (isBrandNewStore) {
    await upsertFullStateToSupabase(localFallback);
    return { state: localFallback, seeded: true };
  }
  return {
    state: mapSupabaseRowsToState(fetched, localFallback),
    seeded: false
  };
}
async function syncStateDiffToSupabase(prev, next) {
  const client = getSupabaseClient();
  if (!client) return;
  if (!prev) {
    await upsertFullStateToSupabase(next);
    return;
  }
  const storeId = getStoreId();
  const mapped = mapStateToSupabaseRows(next, storeId, getDeviceClientId());
  const jobs = [];
  if (prev.settings !== next.settings || prev.nextInvoiceSeq !== next.nextInvoiceSeq) {
    jobs.push(
      (async () => {
        const { error } = await client.from("pos_settings").upsert(mapped.settingsRow, { onConflict: "store_id" });
        if (error) throw new Error(`pos_settings: ${error.message}`);
      })()
    );
  }
  if (prev.users !== next.users) {
    jobs.push(
      syncTableCollection(
        "pos_users",
        storeId,
        mapped.usersRows,
        prev.users.map((u) => u.id),
        next.users.map((u) => u.id)
      )
    );
  }
  if (prev.products !== next.products) {
    jobs.push(
      syncTableCollection(
        "pos_products",
        storeId,
        mapped.productsRows,
        prev.products.map((p) => p.id),
        next.products.map((p) => p.id)
      )
    );
  }
  if (prev.customers !== next.customers) {
    jobs.push(
      syncTableCollection(
        "pos_customers",
        storeId,
        mapped.customersRows,
        prev.customers.map((c) => c.id),
        next.customers.map((c) => c.id)
      )
    );
  }
  if (prev.suppliers !== next.suppliers) {
    jobs.push(
      syncTableCollection(
        "pos_suppliers",
        storeId,
        mapped.suppliersRows,
        prev.suppliers.map((s) => s.id),
        next.suppliers.map((s) => s.id)
      )
    );
  }
  if (prev.savedDrafts !== next.savedDrafts || prev.completedInvoices !== next.completedInvoices) {
    jobs.push(
      syncTableCollection(
        "pos_invoices",
        storeId,
        mapped.invoicesRows,
        [...prev.savedDrafts, ...prev.completedInvoices].map((i) => i.id),
        [...next.savedDrafts, ...next.completedInvoices].map((i) => i.id)
      )
    );
  }
  if (prev.returns !== next.returns) {
    jobs.push(
      syncTableCollection(
        "pos_returns",
        storeId,
        mapped.returnsRows,
        prev.returns.map((r) => r.id),
        next.returns.map((r) => r.id)
      )
    );
  }
  if (prev.purchases !== next.purchases) {
    jobs.push(
      syncTableCollection(
        "pos_purchases",
        storeId,
        mapped.purchasesRows,
        prev.purchases.map((p) => p.id),
        next.purchases.map((p) => p.id)
      )
    );
  }
  if (prev.damagedRecords !== next.damagedRecords) {
    jobs.push(
      syncTableCollection(
        "pos_damaged_records",
        storeId,
        mapped.damagedRows,
        prev.damagedRecords.map((d) => d.id),
        next.damagedRecords.map((d) => d.id)
      )
    );
  }
  if (prev.vouchers !== next.vouchers) {
    jobs.push(
      syncTableCollection(
        "pos_vouchers",
        storeId,
        mapped.vouchersRows,
        prev.vouchers.map((v) => v.id),
        next.vouchers.map((v) => v.id)
      )
    );
  }
  if (prev.eodClosings !== next.eodClosings) {
    jobs.push(
      syncTableCollection(
        "pos_eod_closings",
        storeId,
        mapped.eodRows,
        prev.eodClosings.map((e) => e.id),
        next.eodClosings.map((e) => e.id)
      )
    );
  }
  if (prev.notifications !== next.notifications) {
    jobs.push(
      syncTableCollection(
        "pos_notifications",
        storeId,
        mapped.notificationsRows,
        prev.notifications.map((n) => n.id),
        next.notifications.slice(0, 80).map((n) => n.id)
      )
    );
  }
  if (jobs.length === 0 && prev.activeInvoice === next.activeInvoice) {
    return;
  }
  await Promise.all(jobs);
  const { error: metaErr } = await client.from("pos_sync_meta").upsert(mapped.syncMetaRow, { onConflict: "store_id" });
  if (metaErr) throw new Error(`pos_sync_meta: ${metaErr.message}`);
}

// src/server/resalaClient.ts
var RESALA_BASE_URL = "https://dev.resala.ly/api/v1";
function normalizeLibyanPhone(raw) {
  const digits = String(raw || "").replace(/[^\d]/g, "");
  let local9 = "";
  if (digits.startsWith("00218") && digits.length === 14) {
    local9 = digits.slice(5);
  } else if (digits.startsWith("218") && digits.length === 12) {
    local9 = digits.slice(3);
  } else if (digits.startsWith("0") && digits.length === 10) {
    local9 = digits.slice(1);
  } else if (digits.length === 9 && digits.startsWith("9")) {
    local9 = digits;
  } else {
    return null;
  }
  if (!/^9[1-4]\d{7}$/.test(local9)) {
    return null;
  }
  return `218${local9}`;
}
function formatLibyanLocalPhone(normalized218) {
  const clean = normalizeLibyanPhone(normalized218);
  if (!clean) return normalized218;
  return `0${clean.slice(3)}`;
}
function getResalaConfig() {
  const apiKey = (process.env.RESALA_API_KEY || "").trim();
  const defaultSender = (process.env.RESALA_SENDER_NAME || "").trim();
  const defaultService = (process.env.RESALA_SERVICE_NAME || "\u0627\u0644\u0623\u0645\u064A\u0631\u0629").trim();
  const defaultTestMode = (process.env.RESALA_TEST_MODE || "").trim().toLowerCase() === "true";
  return { apiKey, defaultSender, defaultService, defaultTestMode };
}
function isResalaConfigured() {
  return Boolean((process.env.RESALA_API_KEY || "").trim());
}
function mapResalaErrorType(status, rawType) {
  if (typeof rawType === "string") {
    const known = [
      "AccountExpired",
      "InsufficientCredit",
      "BadRequest",
      "Unauthorized",
      "TokenExpired",
      "Forbidden",
      "NotFound",
      "InputValidation"
    ];
    if (known.includes(rawType)) {
      return rawType;
    }
  }
  if (status === 429) return "RateLimited";
  if (status === 422) return "InputValidation";
  if (status === 401) return "Unauthorized";
  if (status === 403) return "Forbidden";
  if (status === 404) return "NotFound";
  if (status === 400) return "BadRequest";
  return "Unknown";
}
function mapResalaErrorToArabic(err) {
  switch (err.type) {
    case "MissingApiKey":
      return "\u062E\u062F\u0645\u0629 \u0627\u0644\u0631\u0633\u0627\u0626\u0644 \u063A\u064A\u0631 \u0645\u0641\u0639\u0644\u0629 \u0628\u0639\u062F: \u064A\u0631\u062C\u0649 \u0625\u0636\u0627\u0641\u0629 \u0645\u0641\u062A\u0627\u062D RESALA_API_KEY \u0641\u064A \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062E\u0627\u062F\u0645.";
    case "AccountExpired":
      return "\u0627\u0646\u062A\u0647\u062A \u0635\u0644\u0627\u062D\u064A\u0629 \u062D\u0633\u0627\u0628 \u0631\u0633\u0627\u0644\u0629\u060C \u064A\u0631\u062C\u0649 \u062A\u062C\u062F\u064A\u062F \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0644\u0644\u0645\u062A\u0627\u0628\u0639\u0629.";
    case "InsufficientCredit":
      return "\u0631\u0635\u064A\u062F \u062D\u0633\u0627\u0628 \u0631\u0633\u0627\u0644\u0629 \u063A\u064A\u0631 \u0643\u0627\u0641\u064D \u0644\u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u0646\u0635\u064A\u0629.";
    case "Unauthorized":
    case "TokenExpired":
      return "\u0645\u0641\u062A\u0627\u062D \u0627\u0644\u0631\u0628\u0637 \u0645\u0639 \u062E\u062F\u0645\u0629 \u0631\u0633\u0627\u0644\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0623\u0648 \u0645\u0646\u062A\u0647\u064A \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629.";
    case "Forbidden":
      return "\u0644\u0627 \u062A\u0648\u062C\u062F \u0635\u0644\u0627\u062D\u064A\u0629 \u0644\u062A\u0646\u0641\u064A\u0630 \u0647\u0630\u0627 \u0627\u0644\u0637\u0644\u0628 \u0639\u0628\u0631 \u062E\u062F\u0645\u0629 \u0631\u0633\u0627\u0644\u0629.";
    case "NotFound":
      return "\u0627\u0644\u0645\u0648\u0631\u062F \u0623\u0648 \u0627\u0644\u0642\u0627\u0644\u0628 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F \u0641\u064A \u062E\u062F\u0645\u0629 \u0631\u0633\u0627\u0644\u0629.";
    case "InputValidation": {
      const firstFieldErr = err.errors ? Object.values(err.errors).flat().find(Boolean) : void 0;
      return firstFieldErr || "\u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u062F\u062E\u0644\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 (\u062A\u0623\u0643\u062F \u0645\u0646 \u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0627\u0644\u0644\u064A\u0628\u064A 091/092/093/094).";
    }
    case "RateLimited":
      return "\u062A\u0645 \u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0644\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0625\u0631\u0633\u0627\u0644\u060C \u064A\u0631\u062C\u0649 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0644\u0627\u062D\u0642\u0627\u064B.";
    case "NetworkError":
      return "\u062A\u0639\u0630\u0631 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u062E\u0627\u062F\u0645 \u0627\u0644\u0631\u0633\u0627\u0626\u0644\u060C \u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0648\u062D\u0627\u0648\u0644 \u0645\u062C\u062F\u062F\u0627\u064B.";
    case "BadRequest":
    default:
      return err.message || "\u062A\u0639\u0630\u0631\u062A \u0645\u0639\u0627\u0644\u062C\u0629 \u0637\u0644\u0628 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0631\u0633\u0627\u0644\u0629.";
  }
}
async function parseResalaResponse(res) {
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (res.ok && body) {
    return { ok: true, status: res.status, data: body };
  }
  const errorType = mapResalaErrorType(res.status, body?.type);
  const errorsMap = body && typeof body.errors === "object" && body.errors !== null ? body.errors : void 0;
  return {
    ok: false,
    error: {
      status: typeof body?.status === "number" ? body.status : res.status,
      type: errorType,
      message: typeof body?.message === "string" ? body.message : `HTTP ${res.status}`,
      request_id: typeof body?.request_id === "string" ? body.request_id : void 0,
      errors: errorsMap
    }
  };
}
async function sendResalaPin(params) {
  const { apiKey, defaultSender, defaultService, defaultTestMode } = getResalaConfig();
  if (!apiKey) {
    return {
      ok: false,
      error: {
        status: 503,
        type: "MissingApiKey",
        message: "RESALA_API_KEY is not configured"
      }
    };
  }
  const normalizedPhone = normalizeLibyanPhone(params.phone);
  if (!normalizedPhone) {
    return {
      ok: false,
      error: {
        status: 422,
        type: "InputValidation",
        message: "Invalid Libyan mobile number",
        errors: {
          phone: ["\u064A\u062C\u0628 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0644\u064A\u0628\u064A \u0635\u062D\u064A\u062D \u064A\u0628\u062F\u0623 \u0628\u0640 091 \u0623\u0648 092 \u0623\u0648 093 \u0623\u0648 094 \u0645\u062A\u0628\u0648\u0639\u0627\u064B \u0628\u0640 7 \u0623\u0631\u0642\u0627\u0645."]
        }
      }
    };
  }
  const url = new URL(`${RESALA_BASE_URL}/pins`);
  const serviceName = (params.service_name ?? defaultService).trim();
  if (serviceName) url.searchParams.set("service_name", serviceName);
  const isTest = params.test ?? defaultTestMode;
  if (isTest) url.searchParams.set("test", "true");
  if (params.len) url.searchParams.set("len", String(params.len));
  if (params.autofill) url.searchParams.set("autofill", params.autofill);
  const senderName = (params.sender ?? defaultSender).trim();
  if (senderName) url.searchParams.set("sender", senderName);
  try {
    const res = await fetch(url.toString(), {
      method: "POST",
      signal: AbortSignal.timeout(15e3),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({ phone: normalizedPhone })
    });
    return await parseResalaResponse(res);
  } catch (err) {
    return {
      ok: false,
      error: {
        status: 0,
        type: "NetworkError",
        message: err instanceof Error ? err.message : "Network error calling Resala /pins"
      }
    };
  }
}
async function sendResalaTemplate(params) {
  const { apiKey, defaultSender, defaultTestMode } = getResalaConfig();
  if (!apiKey) {
    return {
      ok: false,
      error: {
        status: 503,
        type: "MissingApiKey",
        message: "RESALA_API_KEY is not configured"
      }
    };
  }
  if (!params.sms_template_id.trim()) {
    return {
      ok: false,
      error: {
        status: 422,
        type: "InputValidation",
        message: "sms_template_id is required",
        errors: { sms_template_id: ["\u0645\u0639\u0631\u0651\u0641 \u0642\u0627\u0644\u0628 \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0645\u0637\u0644\u0648\u0628."] }
      }
    };
  }
  const normalizedRecords = params.records.map((rec) => {
    const norm = normalizeLibyanPhone(rec.phone);
    return {
      ...rec,
      phone: norm ?? rec.phone
    };
  });
  const url = new URL(`${RESALA_BASE_URL}/messages/send-template`);
  url.searchParams.set("sms_template_id", params.sms_template_id.trim());
  const isTest = params.test ?? defaultTestMode;
  if (isTest) url.searchParams.set("test", "true");
  const senderName = (params.sender ?? defaultSender).trim();
  if (senderName) url.searchParams.set("sender", senderName);
  if (params.scheduled_at && !isTest) {
    url.searchParams.set("scheduled_at", params.scheduled_at);
  }
  try {
    const res = await fetch(url.toString(), {
      method: "POST",
      signal: AbortSignal.timeout(15e3),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({ records: normalizedRecords })
    });
    return await parseResalaResponse(res);
  } catch (err) {
    return {
      ok: false,
      error: {
        status: 0,
        type: "NetworkError",
        message: err instanceof Error ? err.message : "Network error calling Resala /messages/send-template"
      }
    };
  }
}
async function getResalaSentView(params = {}) {
  const { apiKey } = getResalaConfig();
  if (!apiKey) {
    return {
      ok: false,
      error: {
        status: 503,
        type: "MissingApiKey",
        message: "RESALA_API_KEY is not configured"
      }
    };
  }
  const url = new URL(`${RESALA_BASE_URL}/sent-view`);
  if (params.filters) url.searchParams.set("filters", params.filters);
  if (params.q) url.searchParams.set("q", params.q);
  if (params.sorts) url.searchParams.set("sorts", params.sorts);
  if (params.page) url.searchParams.set("page", String(params.page));
  if (params.paginate) url.searchParams.set("paginate", String(params.paginate));
  try {
    const res = await fetch(url.toString(), {
      method: "GET",
      signal: AbortSignal.timeout(15e3),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json"
      }
    });
    return await parseResalaResponse(res);
  } catch (err) {
    return {
      ok: false,
      error: {
        status: 0,
        type: "NetworkError",
        message: err instanceof Error ? err.message : "Network error calling Resala /sent-view"
      }
    };
  }
}

// src/server/mypayClient.ts
import crypto from "crypto";
var MYPAY_GATEWAY_LABELS = {
  moamalat: "\u0627\u0644\u0628\u0637\u0627\u0642\u0629 \u0627\u0644\u0645\u0635\u0631\u0641\u064A\u0629 (\u0645\u0639\u0627\u0645\u0644\u0627\u062A)",
  sadad: "\u0633\u062F\u0627\u062F (SADAD)",
  edfali: "\u0627\u062F\u0641\u0639 \u0644\u064A (Edfali)",
  mobicash: "\u0645\u0648\u0628\u064A \u0643\u0627\u0634 (Mobicash)",
  "masrafi-pay": "\u0645\u0635\u0631\u0641\u064A \u0628\u0627\u064A (\u0627\u0644\u062C\u0645\u0647\u0648\u0631\u064A\u0629)",
  "yasr-pay": "\u064A\u0633\u0631 \u0628\u0627\u064A (\u0627\u0644\u062A\u062C\u0627\u0631\u064A \u0627\u0644\u0648\u0637\u0646\u064A)",
  "sahary-pay": "\u0635\u062D\u0627\u0631\u064A \u0628\u0627\u064A (\u0645\u0635\u0631\u0641 \u0627\u0644\u0635\u062D\u0627\u0631\u064A)"
};
function getMyPayConfig() {
  const rawEnv = (process.env.MYPAY_ENV || "sandbox").trim().toLowerCase();
  const env = rawEnv === "production" ? "production" : "sandbox";
  const baseUrl = env === "production" ? "https://mypay.ly/pay/api/v1" : "https://mypay.ly/pay/sandbox/api/v1";
  return {
    env,
    baseUrl,
    clientId: (process.env.MYPAY_CLIENT_ID || "").trim(),
    clientSecret: (process.env.MYPAY_CLIENT_SECRET || "").trim(),
    webhookSecret: (process.env.MYPAY_WEBHOOK_SECRET || "").trim()
  };
}
function isMyPayConfigured() {
  const cfg = getMyPayConfig();
  return Boolean(cfg.clientId && cfg.clientSecret);
}
function extractMyPayError(body, fallbackCode) {
  if (body && typeof body === "object") {
    const obj = body;
    if (obj.message && typeof obj.message === "object" && obj.message.error) {
      if (Array.isArray(obj.message.error)) {
        return obj.message.error.join(" \xB7 ");
      }
      return String(obj.message.error);
    }
    if (typeof obj.message === "string") return obj.message;
  }
  return `\u062E\u0637\u0623 \u0645\u0646 \u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u062F\u0641\u0639 (${fallbackCode})`;
}
async function obtainMyPayAccessToken(cfg) {
  if (!cfg.clientId || !cfg.clientSecret) {
    return {
      ok: false,
      code: 503,
      missingConfig: true,
      error: "\u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u062F\u0641\u0639 MyPay \u063A\u064A\u0631 \u0645\u0641\u0639\u0644\u0629 \u0628\u0639\u062F (\u0623\u0636\u0641 MYPAY_CLIENT_ID \u0648 MYPAY_CLIENT_SECRET \u0641\u064A \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0628\u064A\u0626\u0629)."
    };
  }
  try {
    const res = await fetch(`${cfg.baseUrl}/authentication/token`, {
      method: "POST",
      signal: AbortSignal.timeout(15e3),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        client_id: cfg.clientId,
        secret_id: cfg.clientSecret
      })
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.type === "error" || !json?.data?.access_token) {
      return {
        ok: false,
        code: res.status || 400,
        error: extractMyPayError(json, res.status || 400)
      };
    }
    return { ok: true, data: json.data.access_token };
  } catch (err) {
    return {
      ok: false,
      code: 0,
      error: err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u062F\u0641\u0639 MyPay"
    };
  }
}
async function createMyPayPayment(input) {
  const cfg = getMyPayConfig();
  const tokenRes = await obtainMyPayAccessToken(cfg);
  if (!tokenRes.ok) return tokenRes;
  const formattedAmount = input.amount.toFixed(2);
  const payload = {
    amount: formattedAmount,
    currency: "LYD",
    return_url: input.returnUrl,
    cancel_url: input.cancelUrl,
    custom: input.custom
  };
  if (input.fullName) payload.full_name = input.fullName;
  if (input.email) payload.email = input.email;
  if (input.phone) payload.phone = input.phone;
  if (input.paymentGateway) payload.payment_gateway = input.paymentGateway;
  try {
    const res = await fetch(`${cfg.baseUrl}/payment/create`, {
      method: "POST",
      signal: AbortSignal.timeout(15e3),
      headers: {
        Authorization: `Bearer ${tokenRes.data}`,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify(payload)
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.type === "error" || !json?.data?.token || !json?.data?.payment_url) {
      return {
        ok: false,
        code: res.status || 400,
        error: extractMyPayError(json, res.status || 400)
      };
    }
    return {
      ok: true,
      data: {
        token: json.data.token,
        paymentUrl: json.data.payment_url,
        environment: cfg.env
      }
    };
  } catch (err) {
    return {
      ok: false,
      code: 0,
      error: err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u0625\u0646\u0634\u0627\u0621 \u062C\u0644\u0633\u0629 \u0627\u0644\u062F\u0641\u0639 \u0639\u0628\u0631 MyPay"
    };
  }
}
async function getMyPayPaymentStatus(query) {
  const cfg = getMyPayConfig();
  if (!cfg.clientId || !cfg.clientSecret) {
    return {
      ok: false,
      code: 503,
      missingConfig: true,
      error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0631\u0628\u0637 \u0645\u0639 MyPay \u063A\u064A\u0631 \u0645\u0636\u0627\u0641\u0629 \u0641\u064A \u0627\u0644\u0628\u064A\u0626\u0629."
    };
  }
  if (!query.token && !query.custom) {
    return { ok: false, code: 400, error: "token or custom is required" };
  }
  const url = new URL(`${cfg.baseUrl}/payment/status`);
  if (query.token) url.searchParams.set("token", query.token);
  if (query.custom) url.searchParams.set("custom", query.custom);
  const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`, "utf8").toString("base64");
  try {
    const res = await fetch(url.toString(), {
      method: "GET",
      signal: AbortSignal.timeout(15e3),
      headers: {
        Authorization: `Basic ${basic}`,
        Accept: "application/json"
      }
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.type === "error" || !json?.data) {
      return {
        ok: false,
        code: res.status || 400,
        error: extractMyPayError(json, res.status || 400)
      };
    }
    return { ok: true, data: json.data };
  } catch (err) {
    return {
      ok: false,
      code: 0,
      error: err instanceof Error ? err.message : "\u062A\u0639\u0630\u0631 \u0627\u0644\u0627\u0633\u062A\u0639\u0644\u0627\u0645 \u0639\u0646 \u062D\u0627\u0644\u0629 \u0627\u0644\u062F\u0641\u0639"
    };
  }
}
function verifyMyPayWebhookSignature(rawBody, signatureHeader, secretOverride) {
  const secret = (secretOverride ?? getMyPayConfig().webhookSecret).trim();
  if (!secret || !signatureHeader) return false;
  const received = signatureHeader.trim().toLowerCase();
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex").toLowerCase();
  const receivedBuf = Buffer.from(received, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (receivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(receivedBuf, expectedBuf);
}

// src/server/shopStore.ts
import crypto2 from "crypto";
import fs from "fs";
import path from "path";
var ROOT_DIR = process.cwd();
var IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
var DATA_DIR = IS_SERVERLESS ? path.join("/tmp", "alamira-data") : path.join(ROOT_DIR, "data");
var SHOP_DB_FILE = path.join(DATA_DIR, "shop-db.json");
var EPHEMERAL_SESSION_SECRET = crypto2.randomBytes(32).toString("hex");
function getSessionSecret() {
  const configured = (process.env.SHOP_SESSION_SECRET || "").trim();
  if (configured) return configured;
  const envEntropy = [
    process.env.RESALA_API_KEY,
    process.env.MYPAY_WEBHOOK_SECRET,
    process.env.MYPAY_CLIENT_SECRET,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.VITE_SUPABASE_ANON_KEY
  ].map((v) => (v || "").trim()).filter(Boolean).join(":");
  if (envEntropy) {
    return crypto2.createHash("sha256").update(`alamira-session:${envEntropy}`).digest("hex");
  }
  return EPHEMERAL_SESSION_SECRET;
}
var STARTER_LISTING_DEFAULTS = {
  "prod-1": {
    description: "\u0633\u0645\u0627\u0639\u0627\u062A \u0628\u0644\u0648\u062A\u0648\u062B \u0644\u0627\u0633\u0644\u0643\u064A\u0629 \u0628\u062C\u0648\u062F\u0629 \u0635\u0648\u062A \u0646\u0642\u064A\u0629 \u0648\u0639\u0632\u0644 \u0645\u0645\u062A\u0627\u0632 \u0644\u0644\u0636\u0648\u0636\u0627\u0621 \u0645\u0639 \u0639\u0644\u0628\u0629 \u0634\u062D\u0646 \u062A\u062F\u0648\u0645 \u0637\u0648\u0627\u0644 \u0627\u0644\u064A\u0648\u0645.",
    sortOrder: 1
  },
  "prod-2": {
    description: "\u0634\u0627\u062D\u0646 \u062C\u062F\u0627\u0631\u064A \u0633\u0631\u064A\u0639 \u0628\u062A\u0642\u0646\u064A\u0629 \u0627\u0644\u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u0630\u0643\u064A\u0629 \u0645\u0646 \u0627\u0631\u062A\u0641\u0627\u0639 \u0627\u0644\u062C\u0647\u062F\u060C \u0645\u062A\u0648\u0627\u0641\u0642 \u0645\u0639 \u0623\u063A\u0644\u0628 \u0627\u0644\u0647\u0648\u0627\u062A\u0641 \u0627\u0644\u062D\u062F\u064A\u062B\u0629.",
    sortOrder: 2
  },
  "prod-3": {
    description: "\u0643\u0627\u0628\u0644 \u0634\u062D\u0646 \u0648\u0646\u0642\u0644 \u0628\u064A\u0627\u0646\u0627\u062A Type-C \u0645\u0642\u0648\u0649 \u0628\u0636\u0641\u064A\u0631\u0629 \u0645\u062A\u064A\u0646\u0629 \u0636\u062F \u0627\u0644\u0642\u0637\u0639 \u0648\u0627\u0644\u0627\u0646\u062B\u0646\u0627\u0621.",
    sortOrder: 3
  },
  "prod-4": {
    description: "\u0633\u0627\u0639\u0629 \u0630\u0643\u064A\u0629 \u0628\u0631\u0648 \u0628\u0634\u0627\u0634\u0629 \u0639\u0627\u0644\u064A\u0629 \u0627\u0644\u062F\u0642\u0629 \u062A\u062F\u0639\u0645 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0648\u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0648\u0645\u0631\u0627\u0642\u0628\u0629 \u0627\u0644\u0646\u0634\u0627\u0637 \u0627\u0644\u064A\u0648\u0645\u064A.",
    sortOrder: 4
  }
};
function createEmptyShopDb() {
  return {
    customers: [],
    otpChallenges: {},
    usedOtpJtis: {},
    otpStatelessFailures: {},
    walletTopups: [],
    walletTransactions: [],
    orders: [],
    listings: [],
    excludedProductIds: [],
    listingsInitialized: false,
    nextOrderSeq: 1001,
    storefrontConfig: createDefaultStorefrontConfig(),
    updatedAt: Date.now()
  };
}
function readShopDb() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(SHOP_DB_FILE)) {
      const raw = fs.readFileSync(SHOP_DB_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      const base = createEmptyShopDb();
      return {
        ...base,
        ...parsed,
        customers: Array.isArray(parsed.customers) ? parsed.customers : [],
        otpChallenges: parsed.otpChallenges && typeof parsed.otpChallenges === "object" ? parsed.otpChallenges : {},
        usedOtpJtis: parsed.usedOtpJtis && typeof parsed.usedOtpJtis === "object" ? parsed.usedOtpJtis : {},
        otpStatelessFailures: parsed.otpStatelessFailures && typeof parsed.otpStatelessFailures === "object" ? parsed.otpStatelessFailures : {},
        walletTopups: Array.isArray(parsed.walletTopups) ? parsed.walletTopups : [],
        walletTransactions: Array.isArray(parsed.walletTransactions) ? parsed.walletTransactions : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        listings: Array.isArray(parsed.listings) ? parsed.listings : [],
        excludedProductIds: Array.isArray(parsed.excludedProductIds) ? Array.from(
          new Set(
            parsed.excludedProductIds.filter((id) => typeof id === "string" && id.length > 0)
          )
        ) : [],
        listingsInitialized: Boolean(parsed.listingsInitialized),
        nextOrderSeq: typeof parsed.nextOrderSeq === "number" && parsed.nextOrderSeq >= 1001 ? parsed.nextOrderSeq : 1001,
        storefrontConfig: sanitizeStorefrontConfig(parsed.storefrontConfig, base.storefrontConfig)
      };
    }
  } catch (err) {
    console.error("Failed to read shop database, initializing fresh:", err);
  }
  const fresh = createEmptyShopDb();
  writeShopDb(fresh);
  return fresh;
}
function writeShopDb(state) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${SHOP_DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  const payload = {
    ...state,
    updatedAt: Date.now()
  };
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), "utf-8");
  fs.renameSync(tmpFile, SHOP_DB_FILE);
}
function ensureStarterListings(posDb) {
  const shopDb = readShopDb();
  if (shopDb.listingsInitialized) return shopDb;
  const excludedSet = new Set(shopDb.excludedProductIds || []);
  if (shopDb.listings.length === 0) {
    const now = Date.now();
    const starterListings = [];
    for (const prod of posDb.products || []) {
      const starterMeta = STARTER_LISTING_DEFAULTS[prod.id];
      if (!starterMeta || prod.hidden || excludedSet.has(prod.id)) continue;
      starterListings.push({
        id: `lst-${prod.id}`,
        productId: prod.id,
        description: starterMeta.description,
        categoryOverride: void 0,
        images: prod.image ? [prod.image] : [],
        status: "published",
        sortOrder: starterMeta.sortOrder,
        createdAt: now,
        updatedAt: now
      });
    }
    shopDb.listings = starterListings;
  }
  shopDb.listingsInitialized = true;
  writeShopDb(shopDb);
  return shopDb;
}
function mergeShopDbFromRemote(remote) {
  const local = readShopDb();
  const localLatestTxByCustomer = /* @__PURE__ */ new Map();
  for (const t of local.walletTransactions) {
    const cur = localLatestTxByCustomer.get(t.customerId) || 0;
    if (t.createdAt > cur) localLatestTxByCustomer.set(t.customerId, t.createdAt);
  }
  const remoteLatestTxByCustomer = /* @__PURE__ */ new Map();
  for (const t of remote.walletTransactions || []) {
    const cur = remoteLatestTxByCustomer.get(t.customerId) || 0;
    if (t.createdAt > cur) remoteLatestTxByCustomer.set(t.customerId, t.createdAt);
  }
  const custMap = /* @__PURE__ */ new Map();
  for (const c of remote.customers || []) custMap.set(c.id, c);
  for (const c of local.customers) {
    const prev = custMap.get(c.id);
    if (!prev) {
      custMap.set(c.id, c);
      continue;
    }
    const localTs = Math.max(c.lastLoginAt || 0, localLatestTxByCustomer.get(c.id) || 0);
    const remoteTs = Math.max(prev.lastLoginAt || 0, remoteLatestTxByCustomer.get(c.id) || 0);
    if (localTs >= remoteTs) {
      custMap.set(c.id, c);
    }
  }
  const txMap = /* @__PURE__ */ new Map();
  for (const t of remote.walletTransactions || []) txMap.set(t.id, t);
  for (const t of local.walletTransactions) txMap.set(t.id, t);
  const topupMap = /* @__PURE__ */ new Map();
  for (const tp of remote.walletTopups || []) topupMap.set(tp.id, tp);
  for (const tp of local.walletTopups) {
    const existing = topupMap.get(tp.id);
    if (!existing || existing.status === "pending") {
      topupMap.set(tp.id, tp);
    }
  }
  const orderMap = /* @__PURE__ */ new Map();
  for (const o of remote.orders || []) orderMap.set(o.id, o);
  for (const o of local.orders) {
    const existing = orderMap.get(o.id);
    if (!existing || o.updatedAt >= existing.updatedAt) {
      orderMap.set(o.id, o);
    }
  }
  const mergedByProductId = /* @__PURE__ */ new Map();
  for (const l of remote.listings || []) {
    const prev = mergedByProductId.get(l.productId);
    if (!prev || l.updatedAt >= prev.updatedAt) {
      mergedByProductId.set(l.productId, l);
    }
  }
  for (const l of local.listings) {
    const existing = mergedByProductId.get(l.productId);
    if (!existing || l.updatedAt >= existing.updatedAt) {
      mergedByProductId.set(l.productId, l);
    }
  }
  const mergedListingsMap = /* @__PURE__ */ new Map();
  for (const l of mergedByProductId.values()) {
    mergedListingsMap.set(l.id, l);
  }
  const mergedOtpChallenges = {
    ...remote.otpChallenges || {},
    ...local.otpChallenges
  };
  const mergedCustomers = Array.from(custMap.values()).sort((a, b) => b.createdAt - a.createdAt);
  const mergedTx = Array.from(txMap.values()).sort((a, b) => b.createdAt - a.createdAt);
  const mergedTopups = Array.from(topupMap.values()).sort((a, b) => b.createdAt - a.createdAt);
  const mergedOrders = Array.from(orderMap.values()).sort((a, b) => b.createdAt - a.createdAt);
  const mergedListings = Array.from(mergedListingsMap.values()).sort(
    (a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt
  );
  const nextSeqFromOrders = mergedOrders.reduce((max, o) => {
    const m = /^SHOP-(\d+)$/i.exec(o.orderNumber || "");
    const num = m ? Number(m[1]) : 0;
    return Number.isFinite(num) && num >= max ? num + 1 : max;
  }, local.nextOrderSeq || 1001);
  const activeListedProductIds = new Set(mergedListings.map((l) => l.productId));
  const mergedExcludedProductIds = Array.from(
    /* @__PURE__ */ new Set([...remote.excludedProductIds || [], ...local.excludedProductIds || []])
  ).filter((pid) => typeof pid === "string" && pid.length > 0 && !activeListedProductIds.has(pid));
  const remoteConfig = remote.storefrontConfig ? sanitizeStorefrontConfig(remote.storefrontConfig) : void 0;
  const localConfig = sanitizeStorefrontConfig(local.storefrontConfig);
  const mergedConfig = remoteConfig && remoteConfig.updatedAt >= localConfig.updatedAt ? remoteConfig : localConfig;
  const next = {
    ...local,
    customers: mergedCustomers,
    otpChallenges: mergedOtpChallenges,
    walletTopups: mergedTopups,
    walletTransactions: mergedTx,
    orders: mergedOrders,
    listings: mergedListings,
    excludedProductIds: mergedExcludedProductIds,
    listingsInitialized: local.listingsInitialized || Boolean(remote.hasRemoteListings) || mergedListings.length > 0 || mergedExcludedProductIds.length > 0,
    nextOrderSeq: Math.max(local.nextOrderSeq || 1001, nextSeqFromOrders),
    storefrontConfig: mergedConfig,
    updatedAt: Date.now()
  };
  writeShopDb(next);
  return next;
}
function toAdminListingView(listing, posProducts) {
  const posProd = posProducts.find((p) => p.id === listing.productId);
  const effectiveCategory = (listing.categoryOverride || posProd?.category || "\u0639\u0627\u0645").trim() || "\u0639\u0627\u0645";
  return {
    listing,
    productExists: Boolean(posProd),
    posHidden: Boolean(posProd?.hidden),
    name: posProd?.name || "\u0635\u0646\u0641 \u0645\u062D\u0630\u0648\u0641 \u0645\u0646 \u0627\u0644\u0645\u0646\u0638\u0648\u0645\u0629",
    sku: posProd?.sku || "",
    barcode: posProd?.barcode || "",
    posCategory: posProd?.category || "\u0639\u0627\u0645",
    effectiveCategory,
    price: posProd ? round2(posProd.price) : 0,
    stock: posProd ? posProd.stock : 0,
    costPrice: posProd ? round2(posProd.costPrice) : 0,
    posImage: posProd?.image
  };
}
function getAdminShopListings(posDb) {
  const shopDb = ensureStarterListings(posDb);
  return shopDb.listings.slice().sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt).map((listing) => toAdminListingView(listing, posDb.products || []));
}
function publishAllMissingPosListings(posDb) {
  const shopDb = ensureStarterListings(posDb);
  const byProductId = new Map(shopDb.listings.map((l) => [l.productId, l]));
  const excludedSet = new Set(shopDb.excludedProductIds || []);
  const now = Date.now();
  let maxOrder = shopDb.listings.reduce((m, l) => Math.max(m, l.sortOrder || 0), 0);
  let createdCount = 0;
  for (const prod of posDb.products || []) {
    if (prod.hidden) continue;
    if (excludedSet.has(prod.id)) continue;
    if (byProductId.has(prod.id)) continue;
    maxOrder += 1;
    const starterMeta = STARTER_LISTING_DEFAULTS[prod.id];
    const created = {
      id: `lst-${prod.id}`,
      productId: prod.id,
      description: starterMeta?.description || "",
      categoryOverride: void 0,
      images: prod.image ? [prod.image] : [],
      status: "published",
      sortOrder: maxOrder,
      createdAt: now,
      updatedAt: now
    };
    shopDb.listings.push(created);
    byProductId.set(prod.id, created);
    createdCount += 1;
  }
  shopDb.listingsInitialized = true;
  if (createdCount > 0) {
    writeShopDb(shopDb);
  }
  return {
    createdCount,
    listings: shopDb.listings.slice().sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt).map((listing) => toAdminListingView(listing, posDb.products || []))
  };
}
function searchPosProductsForShop(posDb, query = "") {
  const shopDb = ensureStarterListings(posDb);
  const listingByProductId = new Map(shopDb.listings.map((l) => [l.productId, l]));
  const q = query.trim().toLowerCase();
  return (posDb.products || []).filter((p) => !p.hidden).filter((p) => {
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.extraBarcodes ?? []).some((eb) => eb.toLowerCase().includes(q)) || p.id.toLowerCase().includes(q);
  }).map((p) => {
    const existing = listingByProductId.get(p.id);
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      category: p.category,
      price: round2(p.price),
      stock: p.stock,
      image: p.image,
      listingId: existing?.id,
      listingStatus: existing?.status
    };
  });
}
var SAFE_RASTER_DATA_URI_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
function sanitizeImageList(images) {
  if (!Array.isArray(images)) return [];
  const cleaned = [];
  for (const item of images) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("https://") || trimmed.startsWith("http://") || trimmed.startsWith("/") || SAFE_RASTER_DATA_URI_RE.test(trimmed)) {
      if (!cleaned.includes(trimmed)) {
        cleaned.push(trimmed);
      }
    }
    if (cleaned.length >= 10) break;
  }
  return cleaned;
}
function upsertShopListing(posDb, input) {
  const posProd = (posDb.products || []).find((p) => p.id === input.productId && !p.hidden);
  if (!posProd) {
    return { ok: false, status: 404, error: "\u0627\u0644\u0635\u0646\u0641 \u0627\u0644\u0645\u062D\u062F\u062F \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F \u0641\u064A \u0645\u0646\u0638\u0648\u0645\u0629 \u0646\u0642\u0627\u0637 \u0627\u0644\u0628\u064A\u0639" };
  }
  const shopDb = ensureStarterListings(posDb);
  const now = Date.now();
  const validStatus = input.status === "published" || input.status === "hidden" || input.status === "draft" ? input.status : "draft";
  const existing = (input.id ? shopDb.listings.find((l) => l.id === input.id) : void 0) || shopDb.listings.find((l) => l.productId === input.productId);
  const images = input.images !== void 0 ? sanitizeImageList(input.images) : existing?.images ?? (posProd.image ? [posProd.image] : []);
  const sanitizedCompareAt = input.compareAtPrice === null ? void 0 : typeof input.compareAtPrice === "number" && Number.isFinite(input.compareAtPrice) && input.compareAtPrice > 0 ? round2(input.compareAtPrice) : existing?.compareAtPrice;
  const sanitizedBadgeText = input.badgeText !== void 0 ? String(input.badgeText).trim().slice(0, 28) || void 0 : existing?.badgeText;
  shopDb.excludedProductIds = (shopDb.excludedProductIds || []).filter((id) => id !== posProd.id);
  if (existing) {
    existing.description = input.description !== void 0 ? String(input.description).trim() : existing.description;
    existing.categoryOverride = input.categoryOverride !== void 0 ? String(input.categoryOverride).trim() || void 0 : existing.categoryOverride;
    existing.images = images;
    existing.status = validStatus;
    if (typeof input.sortOrder === "number" && Number.isFinite(input.sortOrder)) {
      existing.sortOrder = Math.trunc(input.sortOrder);
    }
    if (input.featured !== void 0) {
      existing.featured = Boolean(input.featured);
    }
    if (input.badgeText !== void 0) {
      existing.badgeText = sanitizedBadgeText;
    }
    if (input.compareAtPrice !== void 0) {
      existing.compareAtPrice = sanitizedCompareAt;
    }
    existing.updatedAt = now;
    shopDb.listingsInitialized = true;
    writeShopDb(shopDb);
    return { ok: true, view: toAdminListingView(existing, posDb.products), isNew: false };
  }
  const maxOrder = shopDb.listings.reduce((m, l) => Math.max(m, l.sortOrder || 0), 0);
  const created = {
    id: `lst-${Date.now()}-${crypto2.randomBytes(2).toString("hex")}`,
    productId: posProd.id,
    description: String(input.description || "").trim(),
    categoryOverride: input.categoryOverride?.trim() || void 0,
    images,
    status: validStatus,
    sortOrder: typeof input.sortOrder === "number" && Number.isFinite(input.sortOrder) ? Math.trunc(input.sortOrder) : maxOrder + 1,
    featured: Boolean(input.featured),
    badgeText: sanitizedBadgeText,
    compareAtPrice: sanitizedCompareAt,
    createdAt: now,
    updatedAt: now
  };
  shopDb.listings.unshift(created);
  shopDb.listingsInitialized = true;
  writeShopDb(shopDb);
  return { ok: true, view: toAdminListingView(created, posDb.products), isNew: true };
}
function updateShopListingById(posDb, listingId, patch) {
  const shopDb = ensureStarterListings(posDb);
  const listing = shopDb.listings.find((l) => l.id === listingId);
  if (!listing) {
    return { ok: false, status: 404, error: "\u0639\u0631\u0636 \u0627\u0644\u0645\u0646\u062A\u062C \u0641\u064A \u0627\u0644\u0645\u062A\u062C\u0631 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" };
  }
  if (patch.description !== void 0) {
    listing.description = String(patch.description).trim();
  }
  if (patch.categoryOverride !== void 0) {
    listing.categoryOverride = String(patch.categoryOverride).trim() || void 0;
  }
  if (patch.images !== void 0) {
    listing.images = sanitizeImageList(patch.images);
  }
  if (patch.status === "draft" || patch.status === "published" || patch.status === "hidden") {
    listing.status = patch.status;
  }
  if (typeof patch.sortOrder === "number" && Number.isFinite(patch.sortOrder)) {
    listing.sortOrder = Math.trunc(patch.sortOrder);
  }
  if (patch.featured !== void 0) {
    listing.featured = Boolean(patch.featured);
  }
  if (patch.badgeText !== void 0) {
    listing.badgeText = String(patch.badgeText).trim().slice(0, 28) || void 0;
  }
  if (patch.compareAtPrice !== void 0) {
    listing.compareAtPrice = patch.compareAtPrice !== null && typeof patch.compareAtPrice === "number" && Number.isFinite(patch.compareAtPrice) && patch.compareAtPrice > 0 ? round2(patch.compareAtPrice) : void 0;
  }
  listing.updatedAt = Date.now();
  writeShopDb(shopDb);
  return { ok: true, view: toAdminListingView(listing, posDb.products || []) };
}
function getStorefrontConfig() {
  const shopDb = readShopDb();
  return sanitizeStorefrontConfig(shopDb.storefrontConfig);
}
function updateStorefrontConfig(patch) {
  const shopDb = readShopDb();
  const next = sanitizeStorefrontConfig(
    { ...patch, updatedAt: Date.now() },
    shopDb.storefrontConfig
  );
  shopDb.storefrontConfig = next;
  writeShopDb(shopDb);
  return next;
}
function bulkUpdateShopListings(posDb, action, orderedIds) {
  const shopDb = ensureStarterListings(posDb);
  const posMap = new Map((posDb.products || []).map((p) => [p.id, p]));
  const now = Date.now();
  let affectedCount = 0;
  if (action === "publish_drafts") {
    for (const l of shopDb.listings) {
      if (l.status === "draft") {
        l.status = "published";
        l.updatedAt = now;
        affectedCount += 1;
      }
    }
  } else if (action === "hide_out_of_stock") {
    for (const l of shopDb.listings) {
      const prod = posMap.get(l.productId);
      if (l.status === "published" && (!prod || prod.itemType !== "service" && prod.stock <= 0)) {
        l.status = "hidden";
        l.updatedAt = now;
        affectedCount += 1;
      }
    }
  } else if (action === "reorder" && Array.isArray(orderedIds)) {
    const orderIdx = /* @__PURE__ */ new Map();
    orderedIds.forEach((id, i) => orderIdx.set(id, i + 1));
    let tail = orderedIds.length + 1;
    for (const l of shopDb.listings) {
      const targetOrder = orderIdx.get(l.id);
      if (targetOrder !== void 0) {
        if (l.sortOrder !== targetOrder) {
          l.sortOrder = targetOrder;
          l.updatedAt = now;
          affectedCount += 1;
        }
      } else {
        l.sortOrder = tail++;
      }
    }
  }
  if (affectedCount > 0) {
    writeShopDb(shopDb);
  }
  return {
    affectedCount,
    listings: shopDb.listings.slice().sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt).map((listing) => toAdminListingView(listing, posDb.products || []))
  };
}
function deleteShopListingById(listingId) {
  const shopDb = readShopDb();
  const target = shopDb.listings.find((l) => l.id === listingId);
  if (!target) {
    return { ok: false, status: 404, error: "\u0639\u0631\u0636 \u0627\u0644\u0645\u0646\u062A\u062C \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" };
  }
  shopDb.listings = shopDb.listings.filter((l) => l.id !== listingId);
  shopDb.excludedProductIds = Array.from(
    /* @__PURE__ */ new Set([...shopDb.excludedProductIds || [], target.productId])
  );
  shopDb.listingsInitialized = true;
  writeShopDb(shopDb);
  return { ok: true, deletedId: listingId, productId: target.productId };
}
function removeShopListingForDeletedProduct(productId) {
  const shopDb = readShopDb();
  const target = shopDb.listings.find((l) => l.productId === productId);
  const hadExcluded = (shopDb.excludedProductIds || []).includes(productId);
  if (!target && !hadExcluded) return null;
  shopDb.listings = shopDb.listings.filter((l) => l.productId !== productId);
  shopDb.excludedProductIds = (shopDb.excludedProductIds || []).filter((id) => id !== productId);
  writeShopDb(shopDb);
  return target ? target.id : null;
}
function buildPublicShopCatalog(posDb) {
  const shopDb = ensureStarterListings(posDb);
  const config2 = sanitizeStorefrontConfig(shopDb.storefrontConfig);
  const hiddenCategorySet = new Set(config2.hiddenCategories.map((c) => c.trim()));
  const posMap = /* @__PURE__ */ new Map();
  for (const p of posDb.products || []) {
    if (!p.hidden) posMap.set(p.id, p);
  }
  const publishedRows = [];
  const orderedListings = shopDb.listings.filter((l) => l.status === "published").sort((a, b) => {
    if (Boolean(a.featured) !== Boolean(b.featured)) {
      return a.featured ? -1 : 1;
    }
    return a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt;
  });
  for (const listing of orderedListings) {
    const p = posMap.get(listing.productId);
    if (!p) continue;
    if (config2.hideOutOfStock && p.itemType !== "service" && p.stock <= 0) continue;
    const effectiveCategory = (listing.categoryOverride || p.category || "\u0639\u0627\u0645").trim() || "\u0639\u0627\u0645";
    if (hiddenCategorySet.has(effectiveCategory)) continue;
    const gallery = listing.images.length > 0 ? listing.images : p.image ? [p.image] : [];
    const unitPrice = round2(p.price);
    const compareAtPrice = typeof listing.compareAtPrice === "number" && listing.compareAtPrice > unitPrice ? round2(listing.compareAtPrice) : void 0;
    publishedRows.push({
      id: p.id,
      listingId: listing.id,
      name: p.name,
      description: listing.description || void 0,
      category: effectiveCategory,
      company: p.company,
      itemType: p.itemType,
      sku: p.sku,
      barcode: p.barcode,
      price: unitPrice,
      compareAtPrice,
      stock: p.stock,
      image: gallery[0],
      images: gallery,
      isShortcut: p.isShortcut,
      featured: Boolean(listing.featured),
      badgeText: listing.badgeText || void 0,
      priceTiers: p.priceTiers
    });
  }
  const rawCategories = Array.from(
    new Set(publishedRows.map((p) => (p.category || "\u0639\u0627\u0645").trim()).filter(Boolean))
  );
  const orderIdx = new Map(config2.categoryOrder.map((c, idx) => [c.trim(), idx]));
  const categories = rawCategories.sort((a, b) => {
    const ia = orderIdx.get(a);
    const ib = orderIdx.get(b);
    if (ia !== void 0 && ib !== void 0) return ia - ib;
    if (ia !== void 0) return -1;
    if (ib !== void 0) return 1;
    return 0;
  });
  const rawSubtitle = (config2.storeSubtitleOverride || posDb.settings.storeSubtitle || "").trim();
  const publicSubtitle = !rawSubtitle || /نقاط\s*(?:ال)?بيع|إدارة\s*الأعمال|POS/i.test(rawSubtitle) ? "\u0623\u062D\u062F\u062B \u0627\u0644\u0647\u0648\u0627\u062A\u0641 \u0648\u0627\u0644\u0625\u0643\u0633\u0633\u0648\u0627\u0631\u0627\u062A \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \xB7 \u062C\u0648\u062F\u0629 \u0648\u062B\u0642\u0629" : rawSubtitle;
  return {
    store: {
      storeName: config2.storeNameOverride || posDb.settings.storeName || "\u0627\u0644\u0623\u0645\u064A\u0631\u0629 \u0644\u0644\u0647\u0627\u062A\u0641 \u0627\u0644\u0646\u0642\u0627\u0644",
      storeSubtitle: publicSubtitle,
      storePhone: config2.supportPhone || posDb.settings.storePhone || "",
      storeAddress: posDb.settings.storeAddress || "",
      taxEnabled: Boolean(posDb.settings.taxEnabled),
      taxRate: Number(posDb.settings.taxRate ?? 0.15),
      storefrontConfig: config2
    },
    categories,
    products: publishedRows
  };
}
function hashPinWithSalt(pin, salt) {
  return crypto2.createHmac("sha256", getSessionSecret()).update(`${salt}:${pin.trim()}`).digest("hex");
}
function canRequestOtp(phone218) {
  const shopDb = readShopDb();
  const existing = shopDb.otpChallenges[phone218];
  if (!existing) return { ok: true };
  const elapsedMs = Date.now() - existing.lastSentAt;
  const cooldownMs = 45e3;
  if (elapsedMs < cooldownMs) {
    return { ok: false, waitSeconds: Math.ceil((cooldownMs - elapsedMs) / 1e3) };
  }
  return { ok: true };
}
function saveOtpChallenge(phone218, pin, resalaPinId) {
  const shopDb = readShopDb();
  const salt = crypto2.randomBytes(16).toString("hex");
  const pinHash = hashPinWithSalt(pin, salt);
  const record = {
    phone: phone218,
    salt,
    pinHash,
    expiresAt: Date.now() + 5 * 60 * 1e3,
    // 5 minutes
    attempts: 0,
    lastSentAt: Date.now(),
    resalaPinId
  };
  shopDb.otpChallenges[phone218] = record;
  writeShopDb(shopDb);
  return record;
}
function verifyOtpChallenge(phone218, candidatePin) {
  const shopDb = readShopDb();
  const rec = shopDb.otpChallenges[phone218];
  if (!rec) {
    return {
      ok: false,
      reason: "not_found",
      error: "\u0644\u0645 \u064A\u062A\u0645 \u0625\u0631\u0633\u0627\u0644 \u0631\u0645\u0632 \u062A\u062D\u0642\u0642 \u0644\u0647\u0630\u0627 \u0627\u0644\u0631\u0642\u0645\u060C \u0627\u0637\u0644\u0628 \u0631\u0645\u0632\u0627\u064B \u062C\u062F\u064A\u062F\u0627\u064B"
    };
  }
  if (Date.now() > rec.expiresAt) {
    delete shopDb.otpChallenges[phone218];
    writeShopDb(shopDb);
    return {
      ok: false,
      reason: "expired",
      error: "\u0627\u0646\u062A\u0647\u062A \u0635\u0644\u0627\u062D\u064A\u0629 \u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u0642\u0642\u060C \u064A\u0631\u062C\u0649 \u0637\u0644\u0628 \u0631\u0645\u0632 \u062C\u062F\u064A\u062F"
    };
  }
  if (rec.attempts >= 5) {
    delete shopDb.otpChallenges[phone218];
    writeShopDb(shopDb);
    return {
      ok: false,
      reason: "max_attempts",
      error: "\u062A\u0645 \u0627\u0633\u062A\u0646\u0641\u0627\u062F \u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0627\u0644\u062A\u062D\u0642\u0642 \u0627\u0644\u0645\u0633\u0645\u0648\u062D\u0629\u060C \u0627\u0637\u0644\u0628 \u0631\u0645\u0632\u0627\u064B \u062C\u062F\u064A\u062F\u0627\u064B"
    };
  }
  const candidateHash = hashPinWithSalt(candidatePin, rec.salt);
  const a = Buffer.from(candidateHash, "utf8");
  const b = Buffer.from(rec.pinHash, "utf8");
  const match = a.length === b.length && crypto2.timingSafeEqual(a, b);
  if (!match) {
    rec.attempts += 1;
    shopDb.otpChallenges[phone218] = rec;
    writeShopDb(shopDb);
    return {
      ok: false,
      reason: "wrong_code",
      error: "\u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u0642\u0642 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u060C \u062A\u0623\u0643\u062F \u0645\u0646 \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0648\u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649"
    };
  }
  delete shopDb.otpChallenges[phone218];
  if (shopDb.otpStatelessFailures?.[phone218]) {
    delete shopDb.otpStatelessFailures[phone218];
  }
  writeShopDb(shopDb);
  return { ok: true };
}
function createSignedOtpChallengeToken(phone218, pin) {
  const salt = crypto2.randomBytes(16).toString("hex");
  const payload = {
    jti: crypto2.randomBytes(12).toString("hex"),
    phone: phone218,
    salt,
    pinHash: hashPinWithSalt(pin, salt),
    expiresAt: Date.now() + 5 * 60 * 1e3
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto2.createHmac("sha256", getSessionSecret()).update(`otp:${encoded}`).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifySignedOtpChallengeToken(token, phone218, candidatePin) {
  if (!token) {
    return { ok: false, error: "\u0644\u0645 \u064A\u062A\u0645 \u0625\u0631\u0633\u0627\u0644 \u0631\u0645\u0632 \u062A\u062D\u0642\u0642 \u0644\u0647\u0630\u0627 \u0627\u0644\u0631\u0642\u0645\u060C \u0627\u0637\u0644\u0628 \u0631\u0645\u0632\u0627\u064B \u062C\u062F\u064A\u062F\u0627\u064B" };
  }
  const parts = token.split(".");
  if (parts.length !== 2) {
    return { ok: false, error: "\u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646\u062A\u0647\u064A \u0623\u0648 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u060C \u0627\u0637\u0644\u0628 \u0631\u0645\u0632\u0627\u064B \u062C\u062F\u064A\u062F\u0627\u064B" };
  }
  const [encoded, sig] = parts;
  const expectedSig = crypto2.createHmac("sha256", getSessionSecret()).update(`otp:${encoded}`).digest("base64url");
  const aSig = Buffer.from(sig, "utf8");
  const bSig = Buffer.from(expectedSig, "utf8");
  if (aSig.length !== bSig.length || !crypto2.timingSafeEqual(aSig, bSig)) {
    return { ok: false, error: "\u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646\u062A\u0647\u064A \u0623\u0648 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u060C \u0627\u0637\u0644\u0628 \u0631\u0645\u0632\u0627\u064B \u062C\u062F\u064A\u062F\u0627\u064B" };
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed.phone || parsed.phone !== phone218 || !parsed.salt || !parsed.pinHash) {
      return { ok: false, error: "\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0644\u0627 \u064A\u0637\u0627\u0628\u0642 \u0637\u0644\u0628 \u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u0642\u0642" };
    }
    const now = Date.now();
    if (!parsed.expiresAt || now > parsed.expiresAt) {
      return { ok: false, error: "\u0627\u0646\u062A\u0647\u062A \u0635\u0644\u0627\u062D\u064A\u0629 \u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u0642\u0642\u060C \u064A\u0631\u062C\u0649 \u0637\u0644\u0628 \u0631\u0645\u0632 \u062C\u062F\u064A\u062F" };
    }
    const shopDb = readShopDb();
    const usedJtis = shopDb.usedOtpJtis || {};
    const failures = shopDb.otpStatelessFailures || {};
    for (const [k, exp] of Object.entries(usedJtis)) {
      if (typeof exp !== "number" || exp < now) {
        delete usedJtis[k];
      }
    }
    for (const [k, rec] of Object.entries(failures)) {
      if (!rec || now - rec.updatedAt > 10 * 60 * 1e3 && now > rec.lockedUntil) {
        delete failures[k];
      }
    }
    if (parsed.jti && usedJtis[parsed.jti]) {
      return { ok: false, error: "\u062A\u0645 \u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0633\u0628\u0642\u0627\u064B\u060C \u064A\u0631\u062C\u0649 \u0637\u0644\u0628 \u0631\u0645\u0632 \u062C\u062F\u064A\u062F" };
    }
    const failRec = failures[phone218];
    if (failRec && now < failRec.lockedUntil) {
      return { ok: false, error: "\u062A\u0645 \u0627\u0633\u062A\u0646\u0641\u0627\u062F \u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0627\u0644\u062A\u062D\u0642\u0642 \u0627\u0644\u0645\u0633\u0645\u0648\u062D\u0629\u060C \u0627\u0637\u0644\u0628 \u0631\u0645\u0632\u0627\u064B \u062C\u062F\u064A\u062F\u0627\u064B" };
    }
    const candidateHash = hashPinWithSalt(candidatePin, parsed.salt);
    const a = Buffer.from(candidateHash, "utf8");
    const b = Buffer.from(parsed.pinHash, "utf8");
    if (a.length !== b.length || !crypto2.timingSafeEqual(a, b)) {
      const prevCount = failRec && now - failRec.updatedAt <= 5 * 60 * 1e3 ? failRec.count : 0;
      const nextCount = prevCount + 1;
      failures[phone218] = {
        count: nextCount,
        lockedUntil: nextCount >= 5 ? now + 5 * 60 * 1e3 : 0,
        updatedAt: now
      };
      shopDb.usedOtpJtis = usedJtis;
      shopDb.otpStatelessFailures = failures;
      writeShopDb(shopDb);
      if (nextCount >= 5) {
        return { ok: false, error: "\u062A\u0645 \u0627\u0633\u062A\u0646\u0641\u0627\u062F \u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0627\u0644\u062A\u062D\u0642\u0642 \u0627\u0644\u0645\u0633\u0645\u0648\u062D\u0629\u060C \u0627\u0637\u0644\u0628 \u0631\u0645\u0632\u0627\u064B \u062C\u062F\u064A\u062F\u0627\u064B" };
      }
      return { ok: false, error: "\u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u0642\u0642 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u060C \u062A\u0623\u0643\u062F \u0645\u0646 \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0648\u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649" };
    }
    if (parsed.jti) {
      usedJtis[parsed.jti] = parsed.expiresAt;
    }
    delete failures[phone218];
    shopDb.usedOtpJtis = usedJtis;
    shopDb.otpStatelessFailures = failures;
    writeShopDb(shopDb);
    return { ok: true };
  } catch {
    return { ok: false, error: "\u062A\u0639\u0630\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0631\u0645\u0632\u060C \u0627\u0637\u0644\u0628 \u0631\u0645\u0632\u0627\u064B \u062C\u062F\u064A\u062F\u0627\u064B" };
  }
}
function createShopSessionToken(customerId) {
  const payload = {
    cid: customerId,
    exp: Date.now() + 14 * 24 * 60 * 60 * 1e3,
    // 14 days
    nonce: crypto2.randomBytes(8).toString("hex")
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto2.createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifyShopSessionToken(token) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto2.createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto2.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed.cid || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return null;
    }
    return parsed.cid;
  } catch {
    return null;
  }
}
function createPosSessionToken(userId) {
  const payload = {
    uid: userId,
    scope: "pos",
    exp: Date.now() + 24 * 60 * 60 * 1e3,
    // 24 hours
    nonce: crypto2.randomBytes(8).toString("hex")
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto2.createHmac("sha256", getSessionSecret()).update(`pos:${encoded}`).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifyPosSessionToken(token) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto2.createHmac("sha256", getSessionSecret()).update(`pos:${encoded}`).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto2.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (parsed.scope !== "pos" || !parsed.uid || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return null;
    }
    return parsed.uid;
  } catch {
    return null;
  }
}
function upsertShopCustomerAndLinkPos(phoneRaw, posDb, options) {
  const phone218 = normalizeLibyanPhone(phoneRaw);
  if (!phone218) {
    return { ok: false, error: "\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0627\u0644\u0644\u064A\u0628\u064A \u063A\u064A\u0631 \u0635\u0627\u0644\u062D" };
  }
  const localPhone = formatLibyanLocalPhone(phone218);
  const shopDb = readShopDb();
  let existing = shopDb.customers.find((c) => c.phone === phone218);
  let isNew = false;
  if (!existing) {
    const cleanedName = (options?.fullName || "").trim();
    if (options?.isRegistration && cleanedName.length < 2) {
      return { ok: false, error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644 \u0644\u0625\u062A\u0645\u0627\u0645 \u0627\u0644\u062A\u0633\u062C\u064A\u0644" };
    }
    isNew = true;
    existing = {
      id: `scust-${Date.now()}-${crypto2.randomBytes(2).toString("hex")}`,
      phone: phone218,
      fullName: cleanedName || `\u0639\u0645\u064A\u0644 ${localPhone}`,
      city: (options?.city || "").trim() || "\u0637\u0631\u0627\u0628\u0644\u0633",
      walletBalance: 0,
      createdAt: Date.now(),
      lastLoginAt: Date.now()
    };
    shopDb.customers.unshift(existing);
  } else {
    existing.lastLoginAt = Date.now();
    if (options?.fullName && options.fullName.trim().length >= 2) {
      existing.fullName = options.fullName.trim();
    }
    if (options?.city && options.city.trim()) {
      existing.city = options.city.trim();
    }
  }
  writeShopDb(shopDb);
  let posMutated = false;
  const posCustomer = posDb.customers.find(
    (c) => normalizeLibyanPhone(c.phone) === phone218
  );
  if (!posCustomer) {
    posDb.customers.unshift({
      id: `cust-shop-${existing.id.slice(-8)}`,
      name: existing.fullName,
      phone: localPhone,
      city: existing.city,
      balance: 0,
      totalPurchases: 0,
      createdAt: formatCurrentDate()
    });
    posMutated = true;
  }
  return { ok: true, customer: existing, posMutated, isNew };
}
function createPendingTopup(customer, amount, gateway, environment) {
  const shopDb = readShopDb();
  const id = `top-${Date.now()}-${crypto2.randomBytes(3).toString("hex")}`;
  const custom = `TOPUP-${id.toUpperCase()}`;
  const rec = {
    id,
    custom,
    customerId: customer.id,
    phone: customer.phone,
    amount: round2(amount),
    gateway,
    environment,
    status: "pending",
    createdAt: Date.now()
  };
  shopDb.walletTopups.unshift(rec);
  writeShopDb(shopDb);
  return rec;
}
function attachTopupPaymentSession(topupId, mypayToken, paymentUrl) {
  const shopDb = readShopDb();
  const rec = shopDb.walletTopups.find((t) => t.id === topupId);
  if (!rec) return;
  rec.mypayToken = mypayToken;
  rec.paymentUrl = paymentUrl;
  writeShopDb(shopDb);
}
function findWalletTopupRecord(lookup) {
  const shopDb = readShopDb();
  return shopDb.walletTopups.find(
    (t) => lookup.custom && t.custom === lookup.custom || lookup.token && t.mypayToken === lookup.token
  );
}
function settleWalletTopupIdempotent(lookup, outcome, meta) {
  const shopDb = readShopDb();
  const rec = shopDb.walletTopups.find(
    (t) => lookup.custom && t.custom === lookup.custom || lookup.token && t.mypayToken === lookup.token
  );
  if (!rec) return { settled: false, newlyCredited: false, error: "\u0639\u0645\u0644\u064A\u0629 \u0627\u0644\u0634\u062D\u0646 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629" };
  if (rec.status === "paid") {
    const cust2 = shopDb.customers.find((c) => c.id === rec.customerId);
    return {
      settled: true,
      newlyCredited: false,
      topup: rec,
      balanceAfter: cust2?.walletBalance ?? 0
    };
  }
  if (outcome !== "success") {
    rec.status = outcome;
    writeShopDb(shopDb);
    return { settled: false, newlyCredited: false, topup: rec };
  }
  if (typeof meta?.verifiedAmount === "number" && Number.isFinite(meta.verifiedAmount) && Math.abs(round2(meta.verifiedAmount) - round2(rec.amount)) > 0.05) {
    return {
      settled: false,
      newlyCredited: false,
      topup: rec,
      error: "\u0642\u064A\u0645\u0629 \u0627\u0644\u062F\u0641\u0639 \u0627\u0644\u0645\u0633\u062A\u0644\u0645\u0629 \u0644\u0627 \u062A\u0637\u0627\u0628\u0642 \u0642\u064A\u0645\u0629 \u0627\u0644\u0634\u062D\u0646 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629"
    };
  }
  const cust = shopDb.customers.find((c) => c.id === rec.customerId);
  if (!cust) return { settled: false, newlyCredited: false };
  rec.status = "paid";
  rec.paidAt = Date.now();
  rec.trxRef = meta?.trxRef || rec.mypayToken;
  cust.walletBalance = round2(cust.walletBalance + rec.amount);
  const tx = {
    id: `wtx-${Date.now()}-${crypto2.randomBytes(2).toString("hex")}`,
    customerId: cust.id,
    type: "topup",
    amount: rec.amount,
    balanceAfter: cust.walletBalance,
    reference: rec.custom,
    gateway: meta?.gateway || rec.gateway,
    note: `\u062A\u0639\u0628\u0626\u0629 \u0627\u0644\u0645\u062D\u0641\u0638\u0629 \u0639\u0628\u0631 ${meta?.gateway || rec.gateway}`,
    createdAt: Date.now()
  };
  shopDb.walletTransactions.unshift(tx);
  writeShopDb(shopDb);
  return {
    settled: true,
    newlyCredited: true,
    topup: rec,
    balanceAfter: cust.walletBalance
  };
}
function syncConfirmedOrderIntoPos(order, posDb, options) {
  if (options.deductStock && !order.stockDeducted) {
    for (const item of order.items) {
      const prod = posDb.products.find((p) => p.id === item.productId);
      if (prod && prod.itemType !== "service") {
        prod.stock = Math.max(0, prod.stock - item.quantity);
      }
    }
    order.stockDeducted = true;
  }
  const phone218 = normalizeLibyanPhone(order.customerPhone) || order.customerPhone;
  const localPhone = formatLibyanLocalPhone(phone218);
  let posCustomer = posDb.customers.find(
    (c) => normalizeLibyanPhone(c.phone) === phone218
  );
  if (!posCustomer) {
    posCustomer = {
      id: `cust-shop-${order.customerId.slice(-8)}`,
      name: order.customerName,
      phone: localPhone,
      city: order.city,
      balance: 0,
      totalPurchases: 0,
      createdAt: formatCurrentDate()
    };
    posDb.customers.unshift(posCustomer);
  }
  if (options.createCompletedInvoice && !order.posInvoiceId) {
    const seq = posDb.nextInvoiceSeq || 126;
    posDb.nextInvoiceSeq = seq + 1;
    const invNumber = `#${String(seq).padStart(6, "0")}`;
    const invId = `inv-shop-${order.id}`;
    const invoice = {
      id: invId,
      number: invNumber,
      date: formatCurrentDate(),
      time: formatCurrentTime(),
      customerId: posCustomer.id,
      customerName: posCustomer.name,
      items: order.items.map((it, idx) => {
        const prod = posDb.products.find((p) => p.id === it.productId);
        return {
          id: `srow-${idx}-${it.productId}`,
          productId: it.productId,
          name: it.name,
          category: it.category,
          sku: it.sku,
          unitPrice: it.unitPrice,
          costPrice: prod?.costPrice ?? 0,
          quantity: it.quantity
        };
      }),
      discountType: "fixed",
      discountValue: 0,
      taxRate: posDb.settings.taxEnabled ? posDb.settings.taxRate ?? 0.15 : 0,
      paymentMethod: order.paymentMethod === "cod" ? "cash" : "bank",
      paidAmount: order.grandTotal,
      hasCustomPaid: true,
      status: "completed",
      notes: `\u0637\u0644\u0628 \u0645\u062A\u062C\u0631 \u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A ${order.orderNumber} (${order.shippingAddress})`,
      createdAt: order.createdAt,
      completedAt: Date.now()
    };
    posDb.completedInvoices.unshift(invoice);
    posCustomer.totalPurchases = round2(posCustomer.totalPurchases + order.grandTotal);
    order.posInvoiceId = invId;
  }
  posDb.notifications.unshift({
    id: `notif-shop-${Date.now()}-${crypto2.randomBytes(2).toString("hex")}`,
    title: options.notifTitle,
    message: options.notifMsg,
    time: formatCurrentTime(),
    read: false,
    type: "sale",
    priority: "info",
    actionSection: "online_orders",
    actionLabel: "\u0625\u062F\u0627\u0631\u0629 \u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0645\u062A\u062C\u0631",
    createdAt: Date.now()
  });
}
function placeShopOrder(customerId, input, posDb) {
  const shopDb = ensureStarterListings(posDb);
  const config2 = sanitizeStorefrontConfig(shopDb.storefrontConfig);
  if (!config2.isStoreOpen) {
    return {
      ok: false,
      status: 403,
      error: config2.maintenanceMessage || "\u0627\u0644\u0645\u062A\u062C\u0631 \u0645\u063A\u0644\u0642 \u0645\u0624\u0642\u062A\u0627\u064B \u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u062C\u062F\u064A\u062F\u0629"
    };
  }
  if (!config2.enabledPaymentMethods.includes(input.paymentMethod)) {
    return {
      ok: false,
      status: 422,
      error: "\u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u062F\u0641\u0639 \u0627\u0644\u0645\u062E\u062A\u0627\u0631\u0629 \u063A\u064A\u0631 \u0645\u0641\u0639\u0644\u0629 \u062D\u0627\u0644\u064A\u0627\u064B \u0641\u064A \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0645\u062A\u062C\u0631"
    };
  }
  const customer = shopDb.customers.find((c) => c.id === customerId);
  if (!customer) {
    return { ok: false, status: 401, error: "\u064A\u062C\u0628 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0623\u0648\u0644\u0627\u064B \u0644\u0625\u062A\u0645\u0627\u0645 \u0627\u0644\u0637\u0644\u0628" };
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, status: 400, error: "\u0633\u0644\u0629 \u0627\u0644\u0645\u0634\u062A\u0631\u064A\u0627\u062A \u0641\u0627\u0631\u063A\u0629" };
  }
  const address = (input.shippingAddress || "").trim();
  const city = (input.city || customer.city || "").trim();
  if (address.length < 4 || city.length < 2) {
    return { ok: false, status: 422, error: "\u064A\u0631\u062C\u0649 \u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0645\u062F\u064A\u0646\u0629 \u0648\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0628\u062F\u0642\u0629" };
  }
  const mergedQty = /* @__PURE__ */ new Map();
  for (const row of input.items) {
    const qty = Math.floor(Number(row.quantity));
    if (!row.productId || !Number.isFinite(qty) || qty <= 0) {
      return { ok: false, status: 400, error: "\u0643\u0645\u064A\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 \u0644\u0623\u062D\u062F \u0627\u0644\u0623\u0635\u0646\u0627\u0641" };
    }
    mergedQty.set(row.productId, (mergedQty.get(row.productId) ?? 0) + qty);
  }
  const publishedProductIds = new Set(
    shopDb.listings.filter((l) => l.status === "published").map((l) => l.productId)
  );
  const listingByProductId = new Map(shopDb.listings.map((l) => [l.productId, l]));
  const orderItems = [];
  let subtotal = 0;
  for (const [productId, qty] of mergedQty.entries()) {
    const prod = posDb.products.find((p) => p.id === productId && !p.hidden);
    if (!prod || !publishedProductIds.has(productId)) {
      return { ok: false, status: 404, error: "\u0623\u062D\u062F \u0627\u0644\u0623\u0635\u0646\u0627\u0641 \u0627\u0644\u0645\u062E\u062A\u0627\u0631\u0629 \u063A\u064A\u0631 \u0645\u0646\u0634\u0648\u0631 \u0623\u0648 \u0644\u0645 \u064A\u0639\u062F \u0645\u062A\u0627\u062D\u0627\u064B \u0641\u064A \u0627\u0644\u0645\u062A\u062C\u0631" };
    }
    if (prod.itemType !== "service" && prod.stock < qty) {
      return {
        ok: false,
        status: 409,
        error: `\u0627\u0644\u0643\u0645\u064A\u0629 \u0627\u0644\u0645\u062A\u0648\u0641\u0631\u0629 \u0645\u0646 "${prod.name}" \u0647\u064A (${prod.stock}) \u0641\u0642\u0637`
      };
    }
    const listing = listingByProductId.get(productId);
    const effectiveCategory = (listing?.categoryOverride || prod.category || "\u0639\u0627\u0645").trim() || "\u0639\u0627\u0645";
    const primaryImage = listing?.images?.[0] || prod.image;
    const unitPrice = round2(resolveProductPriceForQty(prod, qty));
    const lineTotal = round2(unitPrice * qty);
    subtotal = round2(subtotal + lineTotal);
    orderItems.push({
      productId: prod.id,
      name: prod.name,
      category: effectiveCategory,
      sku: prod.sku,
      quantity: qty,
      unitPrice,
      lineTotal,
      image: primaryImage
    });
  }
  const taxEnabled = Boolean(posDb.settings.taxEnabled);
  const taxRate = Number(posDb.settings.taxRate ?? 0.15);
  const taxAmount = taxEnabled ? round2(subtotal * taxRate) : 0;
  const deliveryFee = config2.deliveryFee > 0 && (config2.freeShippingThreshold <= 0 || subtotal < config2.freeShippingThreshold) ? round2(config2.deliveryFee) : 0;
  const grandTotal = round2(subtotal + taxAmount + deliveryFee);
  if (input.paymentMethod === "wallet" && customer.walletBalance < grandTotal) {
    return {
      ok: false,
      status: 402,
      error: `\u0631\u0635\u064A\u062F \u0627\u0644\u0645\u062D\u0641\u0638\u0629 \u0627\u0644\u062D\u0627\u0644\u064A (${customer.walletBalance.toFixed(2)} \u062F.\u0644) \u063A\u064A\u0631 \u0643\u0627\u0641\u064D\u060C \u0627\u0644\u0645\u0637\u0644\u0648\u0628 (${grandTotal.toFixed(2)} \u062F.\u0644)`
    };
  }
  const orderId = `sord-${Date.now()}-${crypto2.randomBytes(2).toString("hex")}`;
  const seq = shopDb.nextOrderSeq || 1001;
  shopDb.nextOrderSeq = seq + 1;
  const orderNumber = `SHOP-${seq}`;
  const customRef = `ORD-${orderId.toUpperCase()}`;
  const order = {
    id: orderId,
    orderNumber,
    customerId: customer.id,
    customerName: customer.fullName,
    customerPhone: customer.phone,
    city,
    shippingAddress: address,
    notes: (input.notes || "").trim(),
    items: orderItems,
    subtotal,
    deliveryFee,
    taxAmount,
    grandTotal,
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentMethod === "wallet" ? "paid" : input.paymentMethod === "mypay" ? "awaiting_payment" : "unpaid",
    fulfillmentStatus: input.paymentMethod === "mypay" ? "awaiting_payment" : "pending",
    gateway: input.paymentMethod === "mypay" ? input.gateway || "moamalat" : void 0,
    mypayCustom: input.paymentMethod === "mypay" ? customRef : void 0,
    stockDeducted: false,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  let posMutated = false;
  if (input.paymentMethod === "wallet") {
    customer.walletBalance = round2(customer.walletBalance - grandTotal);
    shopDb.walletTransactions.unshift({
      id: `wtx-${Date.now()}-${crypto2.randomBytes(2).toString("hex")}`,
      customerId: customer.id,
      type: "order_payment",
      amount: -grandTotal,
      balanceAfter: customer.walletBalance,
      reference: orderNumber,
      gateway: "wallet",
      note: `\u0633\u062F\u0627\u062F \u0637\u0644\u0628 \u0627\u0644\u0645\u062A\u062C\u0631 ${orderNumber}`,
      createdAt: Date.now()
    });
    syncConfirmedOrderIntoPos(order, posDb, {
      deductStock: true,
      createCompletedInvoice: true,
      notifTitle: `\u0637\u0644\u0628 \u0645\u062A\u062C\u0631 \u0645\u062F\u0641\u0648\u0639 \u0628\u0627\u0644\u0645\u062D\u0641\u0638\u0629 (${orderNumber})`,
      notifMsg: `${order.customerName} (${formatLibyanLocalPhone(order.customerPhone)}) \xB7 ${order.grandTotal.toFixed(2)} \u062F.\u0644 \u2014 \u062A\u0645 \u062E\u0635\u0645 \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u0648\u062A\u0642\u064A\u064A\u062F \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629.`
    });
    posMutated = true;
  } else if (input.paymentMethod === "cod") {
    syncConfirmedOrderIntoPos(order, posDb, {
      deductStock: true,
      createCompletedInvoice: false,
      notifTitle: `\u0637\u0644\u0628 \u0645\u062A\u062C\u0631 \u062C\u062F\u064A\u062F \u2014 \u062F\u0641\u0639 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645 (${orderNumber})`,
      notifMsg: `${order.customerName} (${order.city}) \xB7 ${order.grandTotal.toFixed(2)} \u062F.\u0644 \u2014 \u062A\u0645 \u062D\u062C\u0632 \u0627\u0644\u0623\u0635\u0646\u0627\u0641 \u0645\u0646 \u0627\u0644\u0645\u062E\u0632\u0648\u0646 (\u063A\u064A\u0631 \u0645\u062D\u0635\u0644 \u0628\u0639\u062F).`
    });
    posMutated = true;
  }
  shopDb.orders.unshift(order);
  writeShopDb(shopDb);
  return { ok: true, order, posMutated };
}
function attachOrderMyPaySession(orderId, mypayToken) {
  const shopDb = readShopDb();
  const order = shopDb.orders.find((o) => o.id === orderId);
  if (!order) return;
  order.mypayToken = mypayToken;
  order.updatedAt = Date.now();
  writeShopDb(shopDb);
}
function findShopOrderByLookup(lookup) {
  const shopDb = readShopDb();
  return shopDb.orders.find(
    (o) => lookup.custom && o.mypayCustom === lookup.custom || lookup.token && o.mypayToken === lookup.token
  );
}
function settleShopOrderPaymentIdempotent(lookup, outcome, posDb, meta) {
  const shopDb = readShopDb();
  const order = shopDb.orders.find(
    (o) => lookup.custom && o.mypayCustom === lookup.custom || lookup.token && o.mypayToken === lookup.token
  );
  if (!order) return { settled: false, posMutated: false, error: "\u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" };
  if (order.paymentStatus === "paid" || order.paymentStatus === "refunded") {
    return { settled: order.paymentStatus === "paid", posMutated: false, order };
  }
  if (outcome !== "success") {
    order.paymentStatus = "unpaid";
    order.fulfillmentStatus = "cancelled";
    order.updatedAt = Date.now();
    writeShopDb(shopDb);
    return { settled: false, posMutated: false, order };
  }
  if (typeof meta?.verifiedAmount === "number" && Number.isFinite(meta.verifiedAmount) && Math.abs(round2(meta.verifiedAmount) - round2(order.grandTotal)) > 0.05) {
    return {
      settled: false,
      posMutated: false,
      order,
      error: "\u0642\u064A\u0645\u0629 \u0627\u0644\u062F\u0641\u0639 \u0627\u0644\u0645\u0633\u062A\u0644\u0645\u0629 \u0644\u0627 \u062A\u0637\u0627\u0628\u0642 \u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u0637\u0644\u0628"
    };
  }
  if (!order.stockDeducted) {
    for (const item of order.items) {
      const prod = posDb.products.find((p) => p.id === item.productId && !p.hidden);
      if (!prod || prod.itemType !== "service" && prod.stock < item.quantity) {
        const cust = shopDb.customers.find((c) => c.id === order.customerId);
        if (cust) {
          cust.walletBalance = round2(cust.walletBalance + order.grandTotal);
          shopDb.walletTransactions.unshift({
            id: `wtx-${Date.now()}-${crypto2.randomBytes(2).toString("hex")}`,
            customerId: cust.id,
            type: "order_refund",
            amount: order.grandTotal,
            balanceAfter: cust.walletBalance,
            reference: order.orderNumber,
            gateway: order.gateway || "wallet",
            note: `\u0627\u0633\u062A\u0631\u062F\u0627\u062F \u062A\u0644\u0642\u0627\u0626\u064A \u0644\u0637\u0644\u0628 ${order.orderNumber} \u0628\u0633\u0628\u0628 \u0646\u0641\u0627\u062F \u0627\u0644\u0643\u0645\u064A\u0629 \u0642\u0628\u0644 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062F\u0641\u0639`,
            createdAt: Date.now()
          });
        }
        order.paymentStatus = "refunded";
        order.fulfillmentStatus = "cancelled";
        order.updatedAt = Date.now();
        writeShopDb(shopDb);
        return {
          settled: false,
          posMutated: false,
          order,
          error: `\u0646\u0641\u062F\u062A \u0627\u0644\u0643\u0645\u064A\u0629 \u0627\u0644\u0645\u062A\u0627\u062D\u0629 \u0645\u0646 "${item.name}" \u0642\u0628\u0644 \u0625\u062A\u0645\u0627\u0645 \u0627\u0644\u062F\u0641\u0639\u060C \u0648\u062A\u0645 \u0625\u064A\u062F\u0627\u0639 \u0627\u0644\u0645\u0628\u0644\u063A \u0641\u064A \u0645\u062D\u0641\u0638\u062A\u0643`
        };
      }
    }
  }
  order.paymentStatus = "paid";
  order.fulfillmentStatus = "pending";
  order.updatedAt = Date.now();
  syncConfirmedOrderIntoPos(order, posDb, {
    deductStock: true,
    createCompletedInvoice: true,
    notifTitle: `\u0637\u0644\u0628 \u0645\u062A\u062C\u0631 \u0645\u062F\u0641\u0648\u0639 \u0639\u0628\u0631 MyPay (${order.orderNumber})`,
    notifMsg: `${order.customerName} \xB7 ${order.grandTotal.toFixed(2)} \u062F.\u0644 \u2014 \u062A\u0645 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0633\u062F\u0627\u062F \u0648\u062E\u0635\u0645 \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u062A\u0644\u0642\u0627\u0626\u064A\u0627\u064B.`
  });
  writeShopDb(shopDb);
  return { settled: true, posMutated: true, order };
}
function refundOrderOnStockFailure(orderId, reason) {
  const shopDb = readShopDb();
  const order = shopDb.orders.find((o) => o.id === orderId);
  if (!order) return null;
  order.stockDeducted = false;
  order.fulfillmentStatus = "cancelled";
  order.updatedAt = Date.now();
  order.notes = order.notes ? `${order.notes} | ${reason}` : reason;
  if (order.paymentStatus === "paid" && (order.paymentMethod === "wallet" || order.paymentMethod === "mypay")) {
    const cust = shopDb.customers.find((c) => c.id === order.customerId);
    if (cust) {
      cust.walletBalance = round2(cust.walletBalance + order.grandTotal);
      order.paymentStatus = "refunded";
      shopDb.walletTransactions.unshift({
        id: `wtx-${Date.now()}-${crypto2.randomBytes(2).toString("hex")}`,
        customerId: cust.id,
        type: "order_refund",
        amount: order.grandTotal,
        balanceAfter: cust.walletBalance,
        reference: order.orderNumber,
        gateway: "wallet",
        note: `\u0627\u0633\u062A\u0631\u062F\u0627\u062F \u062A\u0644\u0642\u0627\u0626\u064A \u0644\u0644\u0637\u0644\u0628 ${order.orderNumber} \u0628\u0633\u0628\u0628 \u0646\u0641\u0627\u062F \u0627\u0644\u0645\u062E\u0632\u0648\u0646`,
        createdAt: Date.now()
      });
    }
  } else if (order.paymentStatus === "awaiting_payment") {
    order.paymentStatus = "unpaid";
  }
  writeShopDb(shopDb);
  return order;
}
function updateShopOrderStatusByPos(orderId, nextStatus, posDb) {
  const shopDb = readShopDb();
  const order = shopDb.orders.find((o) => o.id === orderId);
  if (!order) {
    return { ok: false, status: 404, error: "\u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" };
  }
  if (order.fulfillmentStatus === "cancelled") {
    return { ok: false, status: 409, error: "\u0644\u0627 \u064A\u0645\u0643\u0646 \u062A\u0639\u062F\u064A\u0644 \u062D\u0627\u0644\u0629 \u0637\u0644\u0628 \u0645\u0644\u063A\u064A \u0645\u0633\u0628\u0642\u0627\u064B" };
  }
  if (order.fulfillmentStatus === "awaiting_payment" && nextStatus !== "cancelled" && nextStatus !== "awaiting_payment") {
    return { ok: false, status: 409, error: "\u0644\u0627 \u064A\u0645\u0643\u0646 \u062A\u062C\u0647\u064A\u0632 \u0623\u0648 \u0634\u062D\u0646 \u0637\u0644\u0628 \u0644\u0645 \u064A\u062A\u0645 \u062A\u0623\u0643\u064A\u062F \u062F\u0641\u0639\u0647 \u0628\u0639\u062F" };
  }
  if (order.fulfillmentStatus === "delivered" && nextStatus !== "delivered" && nextStatus !== "cancelled") {
    return { ok: false, status: 409, error: "\u0644\u0627 \u064A\u0645\u0643\u0646 \u0625\u0631\u062C\u0627\u0639 \u062D\u0627\u0644\u0629 \u0637\u0644\u0628 \u062A\u0645 \u062A\u0633\u0644\u064A\u0645\u0647 \u0645\u0633\u0628\u0642\u0627\u064B" };
  }
  let posMutated = false;
  let stockJustDeducted = false;
  if (nextStatus === "delivered" && order.paymentMethod === "cod" && order.paymentStatus === "unpaid") {
    const needsStockDeduct = !order.stockDeducted;
    order.paymentStatus = "paid";
    syncConfirmedOrderIntoPos(order, posDb, {
      deductStock: needsStockDeduct,
      createCompletedInvoice: true,
      notifTitle: `\u062A\u062D\u0635\u064A\u0644 \u0637\u0644\u0628 \u0627\u0644\u0645\u062A\u062C\u0631 ${order.orderNumber}`,
      notifMsg: `\u062A\u0645 \u062A\u0633\u0644\u064A\u0645 \u0627\u0644\u0637\u0644\u0628 \u0648\u062A\u062D\u0635\u064A\u0644 ${order.grandTotal.toFixed(2)} \u062F.\u0644 \u0648\u0625\u0635\u062F\u0627\u0631 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629.`
    });
    if (needsStockDeduct && order.stockDeducted) {
      stockJustDeducted = true;
    }
    posMutated = true;
  }
  if (nextStatus === "cancelled") {
    if (order.stockDeducted) {
      for (const item of order.items) {
        const prod = posDb.products.find((p) => p.id === item.productId);
        if (prod && prod.itemType !== "service") {
          prod.stock += item.quantity;
        }
      }
      order.stockDeducted = false;
      posMutated = true;
    }
    if (order.posInvoiceId) {
      const inv = posDb.completedInvoices.find((i) => i.id === order.posInvoiceId);
      if (inv && inv.status !== "returned") {
        const invTotals = calculateInvoiceTotals(inv, posDb.settings.taxEnabled);
        inv.status = "returned";
        posDb.returns = posDb.returns || [];
        posDb.returns.unshift({
          id: `ret-shop-${order.id}`,
          invoiceId: inv.id,
          invoiceNumber: inv.number,
          customerId: inv.customerId,
          date: formatCurrentDate(),
          time: formatCurrentTime(),
          items: inv.items.map((it) => ({
            productId: it.productId,
            name: it.name,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            costPrice: it.costPrice
          })),
          refundTotal: invTotals.grandTotal,
          taxRefunded: invTotals.taxAmount,
          cashRefunded: order.paymentMethod === "cod" ? invTotals.grandTotal : 0,
          creditReduced: 0,
          reason: `\u0625\u0644\u063A\u0627\u0621 \u0648\u0645\u0631\u062A\u062C\u0639 \u0637\u0644\u0628 \u0627\u0644\u0645\u062A\u062C\u0631 ${order.orderNumber}`
        });
        if (inv.customerId) {
          const posCust = posDb.customers.find((c) => c.id === inv.customerId);
          if (posCust) {
            posCust.totalPurchases = Math.max(
              0,
              round2(posCust.totalPurchases - invTotals.grandTotal)
            );
          }
        }
        posMutated = true;
      }
    }
    if (order.paymentStatus === "paid" && (order.paymentMethod === "wallet" || order.paymentMethod === "mypay")) {
      const cust = shopDb.customers.find((c) => c.id === order.customerId);
      if (cust) {
        cust.walletBalance = round2(cust.walletBalance + order.grandTotal);
        order.paymentStatus = "refunded";
        shopDb.walletTransactions.unshift({
          id: `wtx-${Date.now()}-${crypto2.randomBytes(2).toString("hex")}`,
          customerId: cust.id,
          type: "order_refund",
          amount: order.grandTotal,
          balanceAfter: cust.walletBalance,
          reference: order.orderNumber,
          gateway: "wallet",
          note: `\u0627\u0633\u062A\u0631\u062F\u0627\u062F \u0642\u064A\u0645\u0629 \u0627\u0644\u0637\u0644\u0628 \u0627\u0644\u0645\u0644\u063A\u0649 ${order.orderNumber} \u0644\u0644\u0645\u062D\u0641\u0638\u0629`,
          createdAt: Date.now()
        });
      }
    }
    posDb.notifications.unshift({
      id: `notif-shop-cancel-${Date.now()}-${crypto2.randomBytes(2).toString("hex")}`,
      title: `\u0625\u0644\u063A\u0627\u0621 \u0637\u0644\u0628 \u0627\u0644\u0645\u062A\u062C\u0631 ${order.orderNumber}`,
      message: `\u062A\u0645 \u0625\u0631\u062C\u0627\u0639 \u0627\u0644\u0643\u0645\u064A\u0627\u062A \u0625\u0644\u0649 \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u0648\u0639\u0643\u0633 \u0623\u062B\u0631 \u0627\u0644\u0637\u0644\u0628 \u0645\u062D\u0627\u0633\u0628\u064A\u0627\u064B.`,
      time: formatCurrentTime(),
      read: false,
      type: "sale",
      priority: "warning",
      actionSection: "online_orders",
      actionLabel: "\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0645\u062A\u062C\u0631",
      createdAt: Date.now()
    });
    posMutated = true;
  }
  order.fulfillmentStatus = nextStatus;
  order.updatedAt = Date.now();
  writeShopDb(shopDb);
  return { ok: true, order, posMutated, stockJustDeducted };
}

// src/server/smartProductAnalyzer.ts
import { GoogleGenAI } from "@google/genai";
var cachedAi = null;
var cachedKey = "";
function getGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return null;
  if (!cachedAi || cachedKey !== apiKey) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
    cachedKey = apiKey;
  }
  return cachedAi;
}
function parseDataUrl(dataUrl) {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
    dataUrl.trim()
  );
  if (!match) return null;
  const rawMime = match[1].toLowerCase();
  return {
    mimeType: rawMime === "image/jpg" ? "image/jpeg" : rawMime,
    base64: match[2]
  };
}
async function analyzeProductBoxWithGemini(input) {
  const parsedImg = parseDataUrl(input.imageDataUrl);
  if (!parsedImg) {
    return { ok: false, status: 422, error: "\u0635\u064A\u063A\u0629 \u0627\u0644\u0635\u0648\u0631\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 \u0644\u0644\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0630\u0643\u064A" };
  }
  if (parsedImg.base64.length > 35e5) {
    return { ok: false, status: 413, error: "\u062D\u062C\u0645 \u0627\u0644\u0635\u0648\u0631\u0629 \u0643\u0628\u064A\u0631 \u062C\u062F\u0627\u064B\u060C \u064A\u0631\u062C\u0649 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0628\u0635\u0648\u0631\u0629 \u0623\u0635\u063A\u0631" };
  }
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error: "\u0645\u064A\u0632\u0629 \u0627\u0644\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0630\u0643\u064A \u062A\u062D\u062A\u0627\u062C \u0636\u0628\u0637 GEMINI_API_KEY \u0641\u064A \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062E\u0627\u062F\u0645 (Secrets)"
    };
  }
  const catsHint = Array.isArray(input.existingCategories) ? input.existingCategories.filter(Boolean).slice(0, 15).join("\u060C ") : "";
  const localBarcode = (input.detectedBarcode || "").trim();
  const prompt = [
    "\u0623\u0646\u062A \u0645\u0633\u0627\u0639\u062F \u0625\u062F\u062E\u0627\u0644 \u0623\u0635\u0646\u0627\u0641 \u0630\u0643\u064A \u0644\u0646\u0638\u0627\u0645 \u0646\u0642\u0627\u0637 \u0628\u064A\u0639 \u0645\u062A\u062C\u0631 \u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0627\u062A \u0648\u0647\u0648\u0627\u062A\u0641 \u0648\u0625\u0643\u0633\u0633\u0648\u0627\u0631\u0627\u062A.",
    "\u0627\u0633\u062A\u062E\u0631\u062C \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0635\u0646\u0641 \u0628\u062F\u0642\u0629 \u0645\u0646 \u0635\u0648\u0631\u0629 \u0627\u0644\u0639\u0644\u0628\u0629 \u0623\u0648 \u0627\u0644\u0645\u0646\u062A\u062C:",
    "- name: \u0627\u0633\u0645 \u0635\u0646\u0641 \u062A\u062C\u0627\u0631\u064A \u0648\u0627\u0636\u062D \u0648\u0645\u062E\u062A\u0635\u0631 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0645\u062A\u0636\u0645\u0646\u0627\u064B \u0627\u0644\u0645\u0627\u0631\u0643\u0629 \u0648\u0627\u0644\u0645\u0648\u062F\u064A\u0644 (\u0645\u062B\u0627\u0644: \u0645\u0627\u0643\u064A\u0646\u0629 \u062D\u0644\u0627\u0642\u0629 \u0643\u0647\u0631\u0628\u0627\u0626\u064A\u0629 Kemei KM-5082).",
    "- brand: \u0627\u0633\u0645 \u0627\u0644\u0634\u0631\u0643\u0629/\u0627\u0644\u0645\u0627\u0631\u0643\u0629 \u0643\u0645\u0627 \u0647\u0648 \u0645\u0637\u0628\u0648\u0639.",
    "- model: \u0631\u0642\u0645 \u0623\u0648 \u0631\u0645\u0632 \u0627\u0644\u0645\u0648\u062F\u064A\u0644 \u0628\u062F\u0642\u0629 \u0643\u0645\u0627 \u0647\u0648 \u0645\u0637\u0628\u0648\u0639 (\u0623\u0648 \u0646\u0635 \u0641\u0627\u0631\u063A \u0625\u0646 \u0644\u0645 \u064A\u0648\u062C\u062F).",
    "- barcode: \u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u0628\u0627\u0631\u0643\u0648\u062F \u0627\u0644\u0645\u0637\u0628\u0648\u0639\u0629 \u0639\u0644\u0649 \u0627\u0644\u0639\u0644\u0628\u0629 \u0628\u062F\u0642\u0629 \u0628\u062F\u0648\u0646 \u0645\u0633\u0627\u0641\u0627\u062A\u060C \u0623\u0648 \u0646\u0635 \u0641\u0627\u0631\u063A \u0625\u0646 \u0644\u0645 \u064A\u0638\u0647\u0631.",
    catsHint ? `- category: \u0627\u062E\u062A\u0631 \u0623\u0646\u0633\u0628 \u062A\u0635\u0646\u064A\u0641 \u0645\u0646 \u0627\u0644\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u062A\u0627\u0644\u064A\u0629 \u0625\u0646 \u0637\u0627\u0628\u0642 \u0627\u0644\u0635\u0646\u0641 (${catsHint})\u060C \u0648\u0625\u0644\u0627 \u0627\u0642\u062A\u0631\u062D \u062A\u0635\u0646\u064A\u0641\u0627\u064B \u0639\u0631\u0628\u064A\u0627\u064B \u0645\u062E\u062A\u0635\u0631\u0627\u064B.` : "- category: \u0627\u0642\u062A\u0631\u062D \u062A\u0635\u0646\u064A\u0641\u0627\u064B \u0639\u0631\u0628\u064A\u0627\u064B \u0645\u062E\u062A\u0635\u0631\u0627\u064B \u0645\u0646\u0627\u0633\u0628\u0627\u064B.",
    "- skuHint: \u0631\u0645\u0632 \u0645\u062E\u062A\u0635\u0631 \u0644\u0644\u0645\u0648\u062F\u064A\u0644 \u0623\u0648 SKU (\u0645\u062B\u0627\u0644 KM-5082).",
    "- notes: \u0633\u0637\u0631 \u0648\u0627\u062D\u062F \u0645\u062E\u062A\u0635\u0631 \u0644\u0644\u0645\u0648\u0627\u0635\u0641\u0627\u062A \u0627\u0644\u0645\u0637\u0628\u0648\u0639\u0629.",
    localBarcode ? `\u0645\u0644\u0627\u062D\u0638\u0629: \u0627\u0644\u0643\u0627\u0645\u064A\u0631\u0627 \u0642\u0631\u0623\u062A \u0645\u0633\u0628\u0642\u0627\u064B \u0627\u0644\u0628\u0627\u0631\u0643\u0648\u062F (${localBarcode}) \u2014 \u062A\u0623\u0643\u062F \u0645\u0646\u0647 \u0623\u0648 \u0627\u0639\u062A\u0645\u062F\u0647.` : ""
  ].filter(Boolean).join("\n");
  try {
    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      input: [
        {
          type: "image",
          mime_type: parsedImg.mimeType,
          data: parsedImg.base64
        },
        {
          type: "text",
          text: prompt
        }
      ],
      system_instruction: "\u0623\u062C\u0628 \u0628\u0628\u064A\u0627\u0646\u0627\u062A \u062F\u0642\u064A\u0642\u0629 \u0648\u0645\u062E\u062A\u0635\u0631\u0629 \u0628\u0627\u0644\u0644\u063A\u0629 \u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u062F\u0648\u0646 \u0627\u062E\u062A\u0644\u0627\u0642 \u0623\u064A \u0623\u0631\u0642\u0627\u0645 \u0628\u0627\u0631\u0643\u0648\u062F \u063A\u064A\u0631 \u0645\u0642\u0631\u0648\u0621\u0629 \u0628\u0648\u0636\u0648\u062D \u0641\u064A \u0627\u0644\u0635\u0648\u0631\u0629.",
      generation_config: {
        thinking_level: "low"
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            name: { type: "string", description: "\u0627\u0633\u0645 \u0627\u0644\u0645\u0646\u062A\u062C \u0627\u0644\u062A\u062C\u0627\u0631\u064A \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0645\u0639 \u0627\u0644\u0645\u0627\u0631\u0643\u0629 \u0648\u0627\u0644\u0645\u0648\u062F\u064A\u0644" },
            brand: { type: "string", description: "\u0627\u0644\u0645\u0627\u0631\u0643\u0629 \u0623\u0648 \u0627\u0644\u0634\u0631\u0643\u0629 \u0627\u0644\u0645\u0635\u0646\u0639\u0629" },
            model: { type: "string", description: "\u0631\u0642\u0645 \u0627\u0644\u0645\u0648\u062F\u064A\u0644 \u0627\u0644\u0645\u0637\u0628\u0648\u0639 \u0639\u0644\u0649 \u0627\u0644\u0639\u0644\u0628\u0629" },
            barcode: { type: "string", description: "\u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u0628\u0627\u0631\u0643\u0648\u062F \u0627\u0644\u0645\u0642\u0631\u0648\u0621\u0629 \u0645\u0646 \u0627\u0644\u0639\u0644\u0628\u0629 \u0628\u062F\u0648\u0646 \u0645\u0633\u0627\u0641\u0627\u062A" },
            category: { type: "string", description: "\u062A\u0635\u0646\u064A\u0641 \u0627\u0644\u0645\u0646\u062A\u062C \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629" },
            skuHint: { type: "string", description: "\u0631\u0645\u0632 \u0645\u0648\u062F\u064A\u0644 \u0645\u062E\u062A\u0635\u0631 \u0644\u0644\u0646\u0638\u0627\u0645" },
            notes: { type: "string", description: "\u0645\u0648\u0627\u0635\u0641\u0627\u062A \u0645\u062E\u062A\u0635\u0631\u0629 \u0625\u0646 \u0648\u062C\u062F\u062A" }
          },
          required: ["name", "brand", "model", "barcode", "category", "skuHint"]
        }
      },
      store: false
    });
    const rawText = (interaction.output_text || "").trim();
    if (!rawText) {
      return { ok: false, status: 502, error: "\u0644\u0645 \u062A\u064F\u0631\u062C\u0639 \u062E\u062F\u0645\u0629 \u0627\u0644\u062A\u062D\u0644\u064A\u0644 \u0628\u064A\u0627\u0646\u0627\u062A \u0648\u0627\u0636\u062D\u0629 \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629" };
    }
    const parsed = JSON.parse(rawText);
    const cleanBarcode = localBarcode || String(parsed.barcode || "").replace(/[^0-9A-Za-z-]/g, "").trim();
    const cleanBrand = String(parsed.brand || "").trim();
    const cleanModel = String(parsed.model || "").trim();
    const cleanName = String(parsed.name || "").trim() || [cleanBrand, cleanModel].filter(Boolean).join(" ").trim();
    const cleanCategory = String(parsed.category || "").trim() || "\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0627\u062A";
    const cleanSku = String(parsed.skuHint || cleanModel || "").trim();
    return {
      ok: true,
      product: {
        name: cleanName,
        brand: cleanBrand,
        model: cleanModel,
        barcode: cleanBarcode,
        category: cleanCategory,
        skuHint: cleanSku,
        notes: String(parsed.notes || "").trim()
      }
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const lower = msg.toLowerCase();
    if (lower.includes("429") || lower.includes("resource_exhausted") || lower.includes("quota")) {
      return {
        ok: false,
        status: 429,
        error: "\u062A\u0645 \u0628\u0644\u0648\u063A \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0627\u0644\u0645\u0624\u0642\u062A \u0644\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A\u060C \u062D\u0627\u0648\u0644 \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A"
      };
    }
    if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
      return {
        ok: false,
        status: 403,
        error: "\u0645\u0641\u062A\u0627\u062D GEMINI_API_KEY \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0623\u0648 \u063A\u064A\u0631 \u0645\u0641\u0639\u0651\u0644 \u0641\u064A \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062E\u0627\u062F\u0645"
      };
    }
    return {
      ok: false,
      status: 500,
      error: `\u062A\u0639\u0630\u0631 \u062A\u062D\u0644\u064A\u0644 \u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0646\u062A\u062C \u062D\u0627\u0644\u064A\u0627\u064B: ${msg.slice(0, 120)}`
    };
  }
}

// src/utils/domainRouting.ts
function normalizeHostname(rawHost) {
  return (rawHost || "").trim().toLowerCase().split(",")[0].trim().split(":")[0].replace(/\.$/, "");
}
function readEnvSetting(viteKey, nodeKey) {
  try {
    const metaEnv = import.meta?.env;
    if (metaEnv && typeof metaEnv[viteKey] === "string" && metaEnv[viteKey]) {
      return String(metaEnv[viteKey]);
    }
  } catch {
  }
  if (typeof process !== "undefined" && process.env) {
    const val = process.env[nodeKey] || process.env[viteKey];
    if (typeof val === "string" && val) return val;
  }
  return "";
}
function parseHostList(raw) {
  const out = /* @__PURE__ */ new Set();
  for (const part of raw.split(",")) {
    const normalized = normalizeHostname(part);
    if (normalized) {
      out.add(normalized);
      if (normalized.startsWith("www.")) {
        out.add(normalized.slice(4));
      } else if (normalized.split(".").length === 2) {
        out.add(`www.${normalized}`);
      }
    }
  }
  return out;
}
function resolveDomainMode(hostname) {
  const clean = normalizeHostname(hostname);
  if (!clean) return "path";
  const explicitShop = parseHostList(readEnvSetting("VITE_SHOP_DOMAINS", "SHOP_DOMAINS"));
  if (explicitShop.has(clean)) return "shop";
  const explicitPos = parseHostList(readEnvSetting("VITE_POS_DOMAINS", "POS_DOMAINS"));
  if (explicitPos.has(clean)) return "pos";
  if (clean === "localhost" || clean === "127.0.0.1" || clean.endsWith(".run.app") || clean.endsWith(".vercel.app")) {
    return "path";
  }
  if (clean.startsWith("shop.") || clean.startsWith("store.")) {
    return "shop";
  }
  if (clean.startsWith("pos.") || clean.startsWith("admin.") || clean.startsWith("erp.") || clean.startsWith("cashier.") || clean.startsWith("system.")) {
    return "pos";
  }
  const fallbackDefault = readEnvSetting(
    "VITE_CUSTOM_DOMAIN_DEFAULT",
    "CUSTOM_DOMAIN_DEFAULT"
  ).trim().toLowerCase();
  if (fallbackDefault === "path") {
    return "path";
  }
  return "shop";
}
function isShopOnlyHost(hostname) {
  return resolveDomainMode(hostname) === "shop";
}
function getShopBasePath(hostname) {
  return isShopOnlyHost(hostname) ? "/" : "/shop";
}

// src/server/apiApp.ts
var IS_SERVERLESS2 = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
var DATA_DIR2 = IS_SERVERLESS2 ? path2.join("/tmp", "alamira-data") : path2.resolve(process.cwd(), "data");
var DB_FILE = path2.join(DATA_DIR2, "pos-db.json");
var MEDIA_DIR = path2.join(DATA_DIR2, "shop-media");
var storeLockChain = Promise.resolve();
function withStoreMutationLock(fn) {
  const next = storeLockChain.then(() => fn());
  storeLockChain = next.then(
    () => void 0,
    () => void 0
  );
  return next;
}
function createSeedDatabase() {
  return {
    products: structuredClone(INITIAL_PRODUCTS),
    customers: structuredClone(INITIAL_CUSTOMERS),
    suppliers: structuredClone(INITIAL_SUPPLIERS),
    activeInvoice: structuredClone(INITIAL_ACTIVE_INVOICE),
    savedDrafts: [],
    completedInvoices: structuredClone(INITIAL_COMPLETED_INVOICES),
    returns: structuredClone(INITIAL_RETURNS),
    purchases: structuredClone(INITIAL_PURCHASES),
    damagedRecords: structuredClone(INITIAL_DAMAGED),
    vouchers: structuredClone(INITIAL_VOUCHERS),
    eodClosings: structuredClone(INITIAL_EOD_CLOSINGS),
    users: structuredClone(INITIAL_USERS),
    notifications: structuredClone(INITIAL_NOTIFICATIONS),
    settings: structuredClone(INITIAL_SETTINGS),
    nextInvoiceSeq: 126,
    updatedAt: Date.now()
  };
}
function readDatabase() {
  try {
    if (!fs2.existsSync(DATA_DIR2)) {
      fs2.mkdirSync(DATA_DIR2, { recursive: true });
    }
    if (fs2.existsSync(DB_FILE)) {
      const raw = fs2.readFileSync(DB_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.products) && parsed.activeInvoice) {
        const seed2 = createSeedDatabase();
        const normalizedUsers = Array.isArray(parsed.users) ? parsed.users.map((u) => normalizeUserPermissions(u)) : seed2.users;
        const activeUser = normalizedUsers.find((u) => u.active) ?? normalizedUsers[0];
        const mergedSettings = {
          ...seed2.settings,
          ...parsed.settings ?? {}
        };
        return {
          ...seed2,
          ...parsed,
          users: normalizedUsers,
          settings: activeUser ? syncSettingsWithActiveUser(mergedSettings, activeUser) : mergedSettings,
          eodClosings: Array.isArray(parsed.eodClosings) ? parsed.eodClosings : [],
          returns: Array.isArray(parsed.returns) ? parsed.returns : [],
          suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : structuredClone(INITIAL_SUPPLIERS)
        };
      }
    }
  } catch (err) {
    console.error("Failed to read POS database, using seed:", err);
  }
  const seed = createSeedDatabase();
  writeDatabase(seed);
  return seed;
}
function writeDatabase(state) {
  if (!fs2.existsSync(DATA_DIR2)) {
    fs2.mkdirSync(DATA_DIR2, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  const payload = {
    ...state,
    updatedAt: Date.now()
  };
  fs2.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), "utf-8");
  fs2.renameSync(tmpFile, DB_FILE);
}
var lastShopSupabasePullAt = 0;
async function pullPosDbWithSupabase(localDb) {
  if (!isSupabaseConfigured) return localDb;
  try {
    const { state } = await hydrateFromSupabase(localDb);
    const merged = {
      ...localDb,
      ...state,
      updatedAt: Date.now()
    };
    writeDatabase(merged);
    return merged;
  } catch {
    return localDb;
  }
}
async function pullShopDbWithSupabase(force = false) {
  const local = readShopDb();
  if (!isSupabaseConfigured) return local;
  const now = Date.now();
  if (!force && local.customers.length > 0 && now - lastShopSupabasePullAt < 3e3) {
    return local;
  }
  try {
    const client = getServerSupabaseClient();
    if (!client) return local;
    const storeId = getStoreId();
    const [custRes, txRes, ordRes, listRes, topupRes, otpRes, shopMetaRes] = await Promise.all([
      client.from("shop_customers").select("*").eq("store_id", storeId),
      client.from("shop_wallet_transactions").select("*").eq("store_id", storeId).order("created_at", { ascending: false }).limit(300),
      client.from("shop_orders").select("*").eq("store_id", storeId).order("created_at", { ascending: false }).limit(300),
      client.from("shop_listings").select("*").eq("store_id", storeId).order("sort_order", { ascending: true }),
      client.from("shop_wallet_topups").select("*").eq("store_id", storeId).order("created_at", { ascending: false }).limit(200),
      client.from("shop_otp_challenges").select("*").eq("store_id", storeId),
      client.from("pos_sync_meta").select("*").eq("store_id", `${storeId}::shop_state`).maybeSingle()
    ]);
    const customers = Array.isArray(custRes.data) ? custRes.data.map((r) => ({
      id: String(r.id),
      phone: String(r.phone),
      fullName: String(r.full_name || ""),
      city: String(r.city || "\u0637\u0631\u0627\u0628\u0644\u0633"),
      walletBalance: Number(r.wallet_balance || 0),
      createdAt: Number(r.created_at || Date.now()),
      lastLoginAt: Number(r.last_login_at || Date.now())
    })) : [];
    const walletTransactions = Array.isArray(txRes.data) ? txRes.data.map((r) => ({
      id: String(r.id),
      customerId: String(r.customer_id),
      type: String(r.type),
      amount: Number(r.amount || 0),
      balanceAfter: Number(r.balance_after || 0),
      reference: String(r.reference || ""),
      gateway: r.gateway ? String(r.gateway) : void 0,
      note: String(r.note || ""),
      createdAt: Number(r.created_at || Date.now())
    })) : [];
    const orders = Array.isArray(ordRes.data) ? ordRes.data.map((r) => ({
      id: String(r.id),
      orderNumber: String(r.order_number || ""),
      customerId: String(r.customer_id || ""),
      customerName: String(r.customer_name || ""),
      customerPhone: String(r.customer_phone || ""),
      city: String(r.city || ""),
      shippingAddress: String(r.shipping_address || ""),
      notes: r.notes ? String(r.notes) : void 0,
      items: Array.isArray(r.items) ? r.items : [],
      subtotal: Number(r.subtotal || 0),
      deliveryFee: typeof r.delivery_fee === "number" || r.delivery_fee != null ? Number(r.delivery_fee || 0) : 0,
      taxAmount: Number(r.tax_amount || 0),
      grandTotal: Number(r.grand_total || 0),
      paymentMethod: String(r.payment_method || "cod"),
      paymentStatus: String(r.payment_status || "unpaid"),
      fulfillmentStatus: String(r.fulfillment_status || "pending"),
      gateway: r.gateway ? String(r.gateway) : void 0,
      mypayToken: r.mypay_token ? String(r.mypay_token) : void 0,
      mypayCustom: r.mypay_custom ? String(r.mypay_custom) : void 0,
      posInvoiceId: r.pos_invoice_id ? String(r.pos_invoice_id) : void 0,
      stockDeducted: Boolean(r.stock_deducted),
      createdAt: Number(r.created_at || Date.now()),
      updatedAt: Number(r.updated_at || Date.now())
    })) : [];
    const shopListingsTableOk = !listRes.error && Array.isArray(listRes.data);
    const tableListings = shopListingsTableOk ? listRes.data.map((r) => ({
      id: String(r.id),
      productId: String(r.product_id),
      description: String(r.description || ""),
      categoryOverride: r.category_override ? String(r.category_override) : void 0,
      images: Array.isArray(r.images) ? r.images : [],
      status: String(r.status || "draft") || "draft",
      sortOrder: Number(r.sort_order || 0),
      featured: Boolean(r.featured),
      badgeText: r.badge_text ? String(r.badge_text) : void 0,
      compareAtPrice: (() => {
        const num = typeof r.compare_at_price === "number" ? r.compare_at_price : Number(r.compare_at_price);
        return Number.isFinite(num) && num > 0 ? num : void 0;
      })(),
      createdAt: Number(r.created_at || Date.now()),
      updatedAt: Number(r.updated_at || Date.now())
    })) : [];
    const backupPayload = shopMetaRes?.data?.active_invoice ?? null;
    const remoteStorefrontConfig = backupPayload?.storefrontConfig ? sanitizeStorefrontConfig(backupPayload.storefrontConfig) : void 0;
    const backupExcludedProductIds = Array.isArray(backupPayload?.excludedProductIds) ? Array.from(
      new Set(
        backupPayload.excludedProductIds.filter(
          (id) => typeof id === "string" && id.length > 0
        )
      )
    ) : [];
    const hasBackupListings = Boolean(
      !shopMetaRes?.error && backupPayload && Array.isArray(backupPayload.listings) && typeof backupPayload.listingsUpdatedAt === "number"
    );
    const backupListings = hasBackupListings ? backupPayload.listings.map((r) => ({
      id: String(r.id || ""),
      productId: String(r.productId ?? r.product_id ?? ""),
      description: String(r.description || ""),
      categoryOverride: r.categoryOverride ? String(r.categoryOverride) : r.category_override ? String(r.category_override) : void 0,
      images: Array.isArray(r.images) ? r.images : [],
      status: String(r.status || "draft") || "draft",
      sortOrder: Number(r.sortOrder ?? r.sort_order ?? 0),
      featured: Boolean(r.featured),
      badgeText: r.badgeText ? String(r.badgeText) : void 0,
      compareAtPrice: typeof r.compareAtPrice === "number" && Number.isFinite(r.compareAtPrice) && r.compareAtPrice > 0 ? r.compareAtPrice : void 0,
      createdAt: Number(r.createdAt ?? r.created_at ?? Date.now()),
      updatedAt: Number(r.updatedAt ?? r.updated_at ?? Date.now())
    })).filter((l) => Boolean(l.id && l.productId)) : [];
    const backupUpdatedAt = hasBackupListings ? Number(backupPayload.listingsUpdatedAt || 0) : 0;
    const backupExplicitEmpty = Boolean(backupPayload?.explicitEmpty);
    const tableMaxUpdatedAt = tableListings.reduce((m, l) => Math.max(m, l.updatedAt || 0), 0);
    let listings = tableListings;
    let hasRemoteListings = shopListingsTableOk;
    if (hasBackupListings) {
      if (!shopListingsTableOk) {
        listings = backupListings;
        hasRemoteListings = true;
      } else if (tableListings.length === 0 && backupListings.length > 0) {
        listings = backupListings;
        hasRemoteListings = true;
      } else if (backupListings.length > 0 && backupUpdatedAt > tableMaxUpdatedAt) {
        listings = backupListings;
        hasRemoteListings = true;
      } else if (backupListings.length === 0 && backupExplicitEmpty && backupUpdatedAt > tableMaxUpdatedAt) {
        listings = [];
        hasRemoteListings = true;
      }
    }
    const walletTopups = Array.isArray(topupRes.data) ? topupRes.data.map((r) => ({
      id: String(r.id),
      custom: String(r.custom),
      customerId: String(r.customer_id),
      phone: String(r.phone),
      amount: Number(r.amount || 0),
      gateway: String(r.gateway || "moamalat"),
      mypayToken: r.mypay_token ? String(r.mypay_token) : void 0,
      paymentUrl: r.payment_url ? String(r.payment_url) : void 0,
      environment: r.environment === "production" ? "production" : "sandbox",
      status: String(r.status || "pending") || "pending",
      trxRef: r.trx_ref ? String(r.trx_ref) : void 0,
      createdAt: Number(r.created_at || Date.now()),
      paidAt: r.paid_at ? Number(r.paid_at) : void 0
    })) : [];
    const otpChallenges = {};
    if (Array.isArray(otpRes.data)) {
      for (const r of otpRes.data) {
        const phone = String(r.phone || "");
        if (!phone) continue;
        otpChallenges[phone] = {
          phone,
          salt: String(r.salt || ""),
          pinHash: String(r.pin_hash || ""),
          expiresAt: Number(r.expires_at || 0),
          attempts: Number(r.attempts || 0),
          lastSentAt: Number(r.last_sent_at || 0),
          resalaPinId: r.resala_pin_id ? String(r.resala_pin_id) : void 0
        };
      }
    }
    lastShopSupabasePullAt = now;
    if (customers.length > 0 || walletTransactions.length > 0 || orders.length > 0 || listings.length > 0 || backupExcludedProductIds.length > 0 || hasRemoteListings || Boolean(remoteStorefrontConfig) || walletTopups.length > 0 || Object.keys(otpChallenges).length > 0) {
      return mergeShopDbFromRemote({
        customers,
        walletTransactions,
        walletTopups,
        otpChallenges,
        orders,
        listings,
        excludedProductIds: backupExcludedProductIds,
        hasRemoteListings,
        storefrontConfig: remoteStorefrontConfig
      });
    }
  } catch {
  }
  return local;
}
async function flushPosOnlyToSupabase(prevDb, nextDb) {
  if (!isSupabaseConfigured || prevDb === nextDb) return;
  try {
    await syncStateDiffToSupabase(prevDb, nextDb);
  } catch (err) {
    console.warn("Supabase POS mirror skipped:", err instanceof Error ? err.message : err);
  }
}
async function mirrorPosAndShopToSupabase(prevDb, nextDb, options) {
  if (!isSupabaseConfigured) {
    return { cloudSynced: false, listingsSynced: false, warning: "Supabase not configured" };
  }
  if (options?.syncPos !== false && prevDb !== nextDb) {
    try {
      await syncStateDiffToSupabase(prevDb, nextDb);
    } catch (err) {
      console.warn("Supabase POS mirror skipped:", err instanceof Error ? err.message : err);
    }
  }
  const warnings = [];
  let backupSynced = false;
  let tableSynced = false;
  try {
    const client = getServerSupabaseClient();
    if (!client) {
      return { cloudSynced: false, listingsSynced: false, warning: "Supabase client unavailable" };
    }
    const storeId = getStoreId();
    const shopDb = readShopDb();
    if (shopDb.customers.length > 0) {
      await client.from("shop_customers").upsert(
        shopDb.customers.map((c) => ({
          store_id: storeId,
          id: c.id,
          phone: c.phone,
          full_name: c.fullName,
          city: c.city,
          wallet_balance: c.walletBalance,
          created_at: c.createdAt,
          last_login_at: c.lastLoginAt
        })),
        { onConflict: "store_id,id" }
      );
    }
    if (shopDb.walletTransactions.length > 0) {
      await client.from("shop_wallet_transactions").upsert(
        shopDb.walletTransactions.slice(0, 150).map((t) => ({
          store_id: storeId,
          id: t.id,
          customer_id: t.customerId,
          type: t.type,
          amount: t.amount,
          balance_after: t.balanceAfter,
          reference: t.reference,
          gateway: t.gateway ?? null,
          note: t.note,
          created_at: t.createdAt
        })),
        { onConflict: "store_id,id" }
      );
    }
    if (shopDb.walletTopups.length > 0) {
      await client.from("shop_wallet_topups").upsert(
        shopDb.walletTopups.slice(0, 150).map((tp) => ({
          store_id: storeId,
          id: tp.id,
          custom: tp.custom,
          customer_id: tp.customerId,
          phone: tp.phone,
          amount: tp.amount,
          gateway: tp.gateway,
          mypay_token: tp.mypayToken ?? null,
          payment_url: tp.paymentUrl ?? null,
          environment: tp.environment,
          status: tp.status,
          trx_ref: tp.trxRef ?? null,
          created_at: tp.createdAt,
          paid_at: tp.paidAt ?? null
        })),
        { onConflict: "store_id,id" }
      );
    }
    if (shopDb.orders.length > 0) {
      const orderRows = shopDb.orders.slice(0, 150).map((o) => ({
        store_id: storeId,
        id: o.id,
        order_number: o.orderNumber,
        customer_id: o.customerId,
        customer_name: o.customerName,
        customer_phone: o.customerPhone,
        city: o.city,
        shipping_address: o.shippingAddress,
        notes: o.notes ?? null,
        items: o.items,
        subtotal: o.subtotal,
        delivery_fee: o.deliveryFee ?? 0,
        tax_amount: o.taxAmount,
        grand_total: o.grandTotal,
        payment_method: o.paymentMethod,
        payment_status: o.paymentStatus,
        fulfillment_status: o.fulfillmentStatus,
        gateway: o.gateway ?? null,
        mypay_token: o.mypayToken ?? null,
        mypay_custom: o.mypayCustom ?? null,
        pos_invoice_id: o.posInvoiceId ?? null,
        stock_deducted: o.stockDeducted,
        created_at: o.createdAt,
        updated_at: o.updatedAt
      }));
      const { error: ordErr } = await client.from("shop_orders").upsert(orderRows, { onConflict: "store_id,id" });
      if (ordErr && /delivery_fee|column/i.test(ordErr.message || "")) {
        const compatRows = orderRows.map(({ delivery_fee: _df, ...rest }) => rest);
        await client.from("shop_orders").upsert(compatRows, { onConflict: "store_id,id" });
      }
    }
    const dedupedByProduct = /* @__PURE__ */ new Map();
    for (const l of shopDb.listings) {
      const prev = dedupedByProduct.get(l.productId);
      if (!prev || l.updatedAt >= prev.updatedAt) {
        dedupedByProduct.set(l.productId, l);
      }
    }
    const dedupedListings = Array.from(dedupedByProduct.values());
    if (dedupedListings.length > 0 || options?.allowEmptyListings) {
      const { error: backupErr } = await client.from("pos_sync_meta").upsert(
        {
          store_id: `${storeId}::shop_state`,
          active_invoice: {
            listings: dedupedListings,
            excludedProductIds: shopDb.excludedProductIds || [],
            listingsUpdatedAt: Date.now(),
            explicitEmpty: dedupedListings.length === 0 && Boolean(options?.allowEmptyListings),
            storefrontConfig: shopDb.storefrontConfig
          },
          last_device_id: "shop-state-backup",
          revision: Date.now(),
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        },
        { onConflict: "store_id" }
      );
      if (backupErr) {
        warnings.push(`pos_sync_meta(shop_state): ${backupErr.message}`);
        console.warn("Supabase shop_state backup error:", backupErr.message);
      } else {
        backupSynced = true;
      }
    } else if (shopDb.storefrontConfig?.updatedAt) {
      const { data: existingMeta } = await client.from("pos_sync_meta").select("active_invoice").eq("store_id", `${storeId}::shop_state`).maybeSingle();
      const prevInv = existingMeta?.active_invoice ?? {};
      const { error: cfgBackupErr } = await client.from("pos_sync_meta").upsert(
        {
          store_id: `${storeId}::shop_state`,
          active_invoice: {
            ...prevInv,
            storefrontConfig: shopDb.storefrontConfig
          },
          last_device_id: "shop-state-backup",
          revision: Date.now(),
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        },
        { onConflict: "store_id" }
      );
      if (!cfgBackupErr) backupSynced = true;
      tableSynced = true;
    } else {
      tableSynced = true;
    }
    if (dedupedListings.length > 0) {
      const richListingRows = dedupedListings.map((l) => ({
        store_id: storeId,
        id: l.id,
        product_id: l.productId,
        description: l.description,
        category_override: l.categoryOverride ?? "",
        images: l.images,
        status: l.status,
        sort_order: l.sortOrder,
        featured: Boolean(l.featured),
        badge_text: l.badgeText ?? null,
        compare_at_price: l.compareAtPrice ?? null,
        created_at: l.createdAt,
        updated_at: l.updatedAt
      }));
      let { error: listUpErr } = await client.from("shop_listings").upsert(richListingRows, { onConflict: "store_id,product_id" });
      if (listUpErr && /featured|badge_text|compare_at_price|column/i.test(listUpErr.message || "")) {
        const compatListingRows = richListingRows.map(
          ({ featured: _f, badge_text: _b, compare_at_price: _c, ...rest }) => rest
        );
        const retry = await client.from("shop_listings").upsert(compatListingRows, { onConflict: "store_id,product_id" });
        listUpErr = retry.error;
      }
      if (listUpErr) {
        warnings.push(`shop_listings: ${listUpErr.message}`);
        console.warn("Supabase shop_listings upsert error:", listUpErr.message);
      } else {
        tableSynced = true;
      }
    } else {
      tableSynced = true;
    }
    const challengeRows = Object.values(shopDb.otpChallenges || {}).map((ch) => ({
      store_id: storeId,
      phone: ch.phone,
      salt: ch.salt,
      pin_hash: ch.pinHash,
      expires_at: ch.expiresAt,
      attempts: ch.attempts,
      last_sent_at: ch.lastSentAt,
      resala_pin_id: ch.resalaPinId ?? null
    }));
    if (challengeRows.length > 0) {
      await client.from("shop_otp_challenges").upsert(challengeRows, { onConflict: "store_id,phone" });
    }
  } catch (err) {
    warnings.push(err instanceof Error ? err.message : "Supabase sync failed");
  }
  const synced = backupSynced || tableSynced;
  return {
    cloudSynced: synced,
    listingsSynced: synced,
    warning: warnings.length > 0 ? warnings.join(" | ") : void 0
  };
}
async function flushMirrorToSupabase(prevDb, nextDb, options) {
  if (!isSupabaseConfigured) {
    return { cloudSynced: false, listingsSynced: false, warning: "Supabase not configured" };
  }
  return mirrorPosAndShopToSupabase(prevDb, nextDb, options);
}
async function deleteShopListingFromSupabase(listingId) {
  if (!isSupabaseConfigured) return { listingsSynced: false };
  const client = getServerSupabaseClient();
  if (!client) return { listingsSynced: false };
  const storeId = getStoreId();
  let ok = false;
  try {
    const { error: delErr } = await client.from("shop_listings").delete().eq("store_id", storeId).eq("id", listingId);
    if (!delErr) ok = true;
  } catch {
  }
  try {
    const shopSnap = readShopDb();
    const remaining = shopSnap.listings;
    const { error: metaErr } = await client.from("pos_sync_meta").upsert(
      {
        store_id: `${storeId}::shop_state`,
        active_invoice: {
          listings: remaining,
          excludedProductIds: shopSnap.excludedProductIds || [],
          listingsUpdatedAt: Date.now(),
          explicitEmpty: remaining.length === 0,
          storefrontConfig: shopSnap.storefrontConfig
        },
        last_device_id: "shop-state-backup",
        revision: Date.now(),
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      },
      { onConflict: "store_id" }
    );
    if (!metaErr) ok = true;
  } catch {
  }
  return { listingsSynced: ok };
}
async function applySupabaseAtomicStockBatch(items, mode) {
  if (!isSupabaseConfigured || items.length === 0) return { ok: true };
  const client = getServerSupabaseClient();
  if (!client) return { ok: true };
  const storeId = getStoreId();
  const applied = [];
  for (const item of items) {
    try {
      const rpcName = mode === "deduct" ? "deduct_pos_product_stock" : "restore_pos_product_stock";
      const { data, error } = await client.rpc(rpcName, {
        p_store_id: storeId,
        p_product_id: item.productId,
        p_qty: item.quantity
      });
      if (error) {
        return { ok: true };
      }
      const payload = data || {};
      if (mode === "deduct" && payload.ok === false && payload.reason === "insufficient_stock") {
        for (const prev of applied) {
          await client.rpc("restore_pos_product_stock", {
            p_store_id: storeId,
            p_product_id: prev.productId,
            p_qty: prev.quantity
          });
        }
        return {
          ok: false,
          error: `\u0627\u0644\u0643\u0645\u064A\u0629 \u0627\u0644\u0645\u062A\u0627\u062D\u0629 \u0627\u0644\u0622\u0646 (${payload.available ?? 0}) \u0641\u0642\u0637\u060C \u064A\u0631\u062C\u0649 \u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0633\u0644\u0629`
        };
      }
      applied.push(item);
    } catch {
      return { ok: true };
    }
  }
  return { ok: true };
}
var SHOP_COOKIE_NAME = "alamira_shop_session";
var SHOP_OTP_COOKIE_NAME = "alamira_shop_otp";
var POS_COOKIE_NAME = "alamira_pos_session";
var POS_LOGIN_FAILURES = /* @__PURE__ */ new Map();
function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}
function getRequestOrigin(req) {
  const proto = req.headers["x-forwarded-proto"]?.split(",")[0]?.trim() || req.protocol || "http";
  const rawHost = req.headers["x-forwarded-host"]?.split(",")[0]?.trim() || req.get("host") || "";
  const hostname = normalizeHostname(rawHost);
  if (hostname && hostname !== "localhost" && hostname !== "127.0.0.1") {
    return `${proto}://${rawHost}`;
  }
  const configured = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  return `${proto}://${rawHost || "localhost:3000"}`;
}
function getShopReturnBase(req) {
  const origin = getRequestOrigin(req);
  const rawHost = req.headers["x-forwarded-host"]?.split(",")[0]?.trim() || req.get("host") || "";
  const basePath = getShopBasePath(rawHost);
  return basePath === "/" ? origin : `${origin}/shop`;
}
function appendCookie(req, res, name, value, maxAgeSec) {
  const proto = req.headers["x-forwarded-proto"]?.split(",")[0]?.trim() || req.protocol;
  const isHttps = proto === "https" || req.secure;
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${maxAgeSec}`
  ];
  if (isHttps) {
    parts.push("SameSite=None", "Secure", "Partitioned");
  } else {
    parts.push("SameSite=Lax");
  }
  res.append("Set-Cookie", parts.join("; "));
}
function setShopSessionCookie(req, res, token) {
  appendCookie(req, res, SHOP_COOKIE_NAME, token, 14 * 24 * 60 * 60);
}
function clearShopSessionCookie(req, res) {
  appendCookie(req, res, SHOP_COOKIE_NAME, "", 0);
}
function setShopOtpCookie(req, res, token) {
  appendCookie(req, res, SHOP_OTP_COOKIE_NAME, token, 5 * 60);
}
function clearShopOtpCookie(req, res) {
  appendCookie(req, res, SHOP_OTP_COOKIE_NAME, "", 0);
}
function setPosSessionCookie(req, res, token) {
  appendCookie(req, res, POS_COOKIE_NAME, token, 24 * 60 * 60);
}
function clearPosSessionCookie(req, res) {
  appendCookie(req, res, POS_COOKIE_NAME, "", 0);
}
function resolveAuthenticatedCustomerId(req) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith("Bearer ")) {
    const cid = verifyShopSessionToken(auth.slice(7).trim());
    if (cid) return cid;
  }
  const cookies = parseCookies(req.headers.cookie);
  return verifyShopSessionToken(cookies[SHOP_COOKIE_NAME]);
}
function resolveAuthenticatedPosUserId(req) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith("Bearer ")) {
    const uid = verifyPosSessionToken(auth.slice(7).trim());
    if (uid) return uid;
  }
  const cookies = parseCookies(req.headers.cookie);
  return verifyPosSessionToken(cookies[POS_COOKIE_NAME]);
}
function verifyPinConstantTime(candidate, actual) {
  const aHash = crypto3.createHash("sha256").update(String(candidate || ""), "utf8").digest();
  const bHash = crypto3.createHash("sha256").update(String(actual || ""), "utf8").digest();
  return crypto3.timingSafeEqual(aHash, bHash);
}
function stripUserPin(user) {
  return {
    ...normalizeUserPermissions(user),
    pin: ""
  };
}
function sanitizePosStateForUser(state) {
  return {
    ...state,
    users: (state.users || []).map(stripUserPin)
  };
}
function isSameUserStructureExceptPin(aRaw, bRaw) {
  const a = normalizeUserPermissions(aRaw);
  const b = normalizeUserPermissions(bRaw);
  return a.id === b.id && a.name === b.name && a.role === b.role && a.canOverridePrice === b.canOverridePrice && a.canNegativeStock === b.canNegativeStock && a.canGiveDiscount === b.canGiveDiscount && a.canProcessReturns === b.canProcessReturns && a.canViewHomeDashboard === b.canViewHomeDashboard && a.canViewProfits === b.canViewProfits && a.canViewFinancials === b.canViewFinancials && a.canManageInventory === b.canManageInventory && a.canManagePurchases === b.canManagePurchases && a.canManageUsers === b.canManageUsers && a.canManageSettings === b.canManageSettings;
}
var PROTECTED_SETTINGS_KEYS = [
  "storeName",
  "storeSubtitle",
  "taxEnabled",
  "taxRate",
  "allowNegativeStock",
  "allowPriceOverride",
  "allowDiscount",
  "allowReturns",
  "canViewHomeDashboard",
  "canViewProfits",
  "canViewFinancials",
  "canManageInventory",
  "canManagePurchases",
  "canManageUsers",
  "canManageSettings",
  "openingCash"
];
function verifyCsrfForCookieMutation(req) {
  if (req.headers.authorization?.startsWith("Bearer ")) {
    return true;
  }
  const xrw = req.headers["x-requested-with"];
  if (xrw === "AlamiraShop" || xrw === "AlamiraPos") {
    return true;
  }
  const origin = req.headers.origin;
  const host = req.headers["x-forwarded-host"]?.split(",")[0]?.trim() || req.get("host");
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}
var VALID_GATEWAYS = /* @__PURE__ */ new Set([
  "moamalat",
  "masrafi-pay",
  "yasr-pay",
  "sahary-pay",
  "edfali",
  "sadad",
  "mobicash"
]);
function createPosExpressApp() {
  const app2 = express();
  app2.set("trust proxy", 1);
  app2.use((req, _res, next) => {
    if (req.body !== void 0 && req.readableEnded) {
      req._body = true;
      if (!req.rawBody && typeof req.body === "object") {
        req.rawBody = Buffer.from(
          JSON.stringify(req.body),
          "utf8"
        );
      }
    }
    next();
  });
  app2.use(
    express.json({
      limit: "10mb",
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      }
    })
  );
  let db = readDatabase();
  app2.get("/api/health", (_req, res) => {
    res.json({ ok: true, updatedAt: db.updatedAt });
  });
  function requirePosAuth(req, res, currentDb, capabilityCheck, deniedMessage = "\u0644\u064A\u0633 \u0644\u062F\u064A\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u0644\u062A\u0646\u0641\u064A\u0630 \u0647\u0630\u0627 \u0627\u0644\u0625\u062C\u0631\u0627\u0621") {
    if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS" && !verifyCsrfForCookieMutation(req)) {
      res.status(403).json({ ok: false, error: "\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u0628\u0647" });
      return null;
    }
    const userId = resolveAuthenticatedPosUserId(req);
    if (!userId) {
      res.status(401).json({ ok: false, error: "\u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0625\u0644\u0649 \u0627\u0644\u0645\u0646\u0638\u0648\u0645\u0629 \u0623\u0648\u0644\u0627\u064B" });
      return null;
    }
    const found = (currentDb.users || []).find((u) => u.id === userId);
    if (!found) {
      clearPosSessionCookie(req, res);
      res.status(401).json({ ok: false, error: "\u0627\u0646\u062A\u0647\u062A \u062C\u0644\u0633\u0629 \u0627\u0644\u0645\u0646\u0638\u0648\u0645\u0629\u060C \u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0645\u062C\u062F\u062F\u0627\u064B" });
      return null;
    }
    const normalizedUser = normalizeUserPermissions(found);
    if (capabilityCheck && !capabilityCheck(normalizedUser)) {
      res.status(403).json({ ok: false, error: deniedMessage });
      return null;
    }
    return normalizedUser;
  }
  app2.get("/api/pos/auth/bootstrap", async (_req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    res.json({
      ok: true,
      storeName: db.settings.storeName,
      storeSubtitle: db.settings.storeSubtitle,
      users: (db.users || []).map(stripUserPin),
      settings: {
        storeName: db.settings.storeName,
        storeSubtitle: db.settings.storeSubtitle,
        taxEnabled: db.settings.taxEnabled,
        taxRate: db.settings.taxRate
      }
    });
  });
  app2.post("/api/pos/auth/login", async (req, res) => {
    const { userId, pin } = req.body || {};
    if (!userId || typeof userId !== "string" || typeof pin !== "string") {
      res.status(400).json({ ok: false, error: "\u0645\u0639\u0631\u0651\u0641 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0648\u0631\u0645\u0632 \u0627\u0644\u062F\u062E\u0648\u0644 \u0645\u0637\u0644\u0648\u0628\u0627\u0646" });
      return;
    }
    const cleanPin = pin.trim();
    if (!/^\d{4,8}$/.test(cleanPin)) {
      res.status(422).json({ ok: false, error: "\u0631\u0645\u0632 \u0627\u0644\u062F\u062E\u0648\u0644 \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0645\u0646 4 \u0625\u0644\u0649 8 \u0623\u0631\u0642\u0627\u0645" });
      return;
    }
    const ip = req.ip || "unknown";
    const failKey = `${ip}:${userId}`;
    const now = Date.now();
    for (const [k, rec] of POS_LOGIN_FAILURES.entries()) {
      if (now > Math.max(rec.lockedUntil, rec.lastAttemptAt) + 10 * 60 * 1e3) {
        POS_LOGIN_FAILURES.delete(k);
      }
    }
    const existingFail = POS_LOGIN_FAILURES.get(failKey);
    if (existingFail && now < existingFail.lockedUntil) {
      const waitSeconds = Math.max(1, Math.ceil((existingFail.lockedUntil - now) / 1e3));
      res.status(429).json({
        ok: false,
        locked: true,
        waitSeconds,
        error: `\u062A\u0645 \u0642\u0641\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0645\u0624\u0642\u062A\u0627\u064B \u0628\u0633\u0628\u0628 \u062A\u0643\u0631\u0627\u0631 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0627\u0644\u062E\u0627\u0637\u0626\u0629. \u0627\u0646\u062A\u0638\u0631 ${waitSeconds} \u062B\u0627\u0646\u064A\u0629.`
      });
      return;
    }
    const loginResult = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      const prev = structuredClone(db);
      const target = db.users.find((u) => u.id === userId);
      if (!target) {
        return { ok: false, status: 401, error: "\u0627\u0644\u062D\u0633\u0627\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" };
      }
      const validPin = verifyPinConstantTime(cleanPin, target.pin.trim());
      if (!validPin) {
        const withinWindow = existingFail && now - existingFail.lastAttemptAt < 5 * 60 * 1e3;
        const nextCount = (withinWindow ? existingFail.count : 0) + 1;
        const locked = nextCount >= 5;
        POS_LOGIN_FAILURES.set(failKey, {
          count: locked ? 0 : nextCount,
          lockedUntil: locked ? now + 3e4 : 0,
          lastAttemptAt: now
        });
        return {
          ok: false,
          status: locked ? 429 : 401,
          locked,
          remainingAttempts: locked ? 0 : Math.max(0, 5 - nextCount),
          error: locked ? "\u062A\u0645 \u062A\u062C\u0627\u0648\u0632 \u0639\u062F\u062F \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0627\u0644\u062E\u0627\u0637\u0626\u0629. \u062A\u0645 \u0642\u0641\u0644 \u0634\u0627\u0634\u0629 \u0627\u0644\u062F\u062E\u0648\u0644 \u0644\u0645\u062F\u0629 30 \u062B\u0627\u0646\u064A\u0629." : "\u0631\u0645\u0632 \u0627\u0644\u062F\u062E\u0648\u0644 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u060C \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649"
        };
      }
      POS_LOGIN_FAILURES.delete(failKey);
      const nextUsers = db.users.map((u) => ({
        ...normalizeUserPermissions(u),
        active: u.id === target.id
      }));
      const activatedUser = nextUsers.find((u) => u.id === target.id);
      const nextSettings = syncSettingsWithActiveUser(db.settings, activatedUser);
      db = {
        ...db,
        users: nextUsers,
        settings: nextSettings,
        updatedAt: Date.now()
      };
      writeDatabase(db);
      await flushPosOnlyToSupabase(prev, db);
      return { ok: true, user: activatedUser, state: db };
    });
    if (!loginResult.ok) {
      res.status(loginResult.status).json({
        ok: false,
        locked: loginResult.locked,
        remainingAttempts: loginResult.remainingAttempts,
        error: loginResult.error
      });
      return;
    }
    const sessionToken = createPosSessionToken(loginResult.user.id);
    setPosSessionCookie(req, res, sessionToken);
    res.json({
      ok: true,
      sessionToken,
      user: stripUserPin(loginResult.user),
      state: sanitizePosStateForUser(loginResult.state)
    });
  });
  app2.post("/api/pos/auth/logout", (req, res) => {
    clearPosSessionCookie(req, res);
    res.json({ ok: true });
  });
  app2.post("/api/pos/auth/change-pin", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db);
    if (!actingUser) return;
    const { currentPin, newPin, targetUserId } = req.body || {};
    const cleanNew = String(newPin || "").trim();
    if (!/^\d{4,8}$/.test(cleanNew)) {
      res.status(422).json({ ok: false, error: "\u0627\u0644\u0631\u0645\u0632 \u0627\u0644\u062C\u062F\u064A\u062F \u064A\u062C\u0628 \u0623\u0646 \u064A\u062A\u0643\u0648\u0646 \u0645\u0646 4 \u0625\u0644\u0649 8 \u0623\u0631\u0642\u0627\u0645" });
      return;
    }
    const effectiveTargetId = targetUserId && targetUserId !== actingUser.id ? targetUserId : actingUser.id;
    if (effectiveTargetId !== actingUser.id && !actingUser.canManageUsers) {
      res.status(403).json({ ok: false, error: "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u062A\u063A\u064A\u064A\u0631 \u0631\u0645\u0632 \u0645\u0633\u062A\u062E\u062F\u0645 \u0622\u062E\u0631" });
      return;
    }
    const outcome = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      const prev = structuredClone(db);
      const idx = db.users.findIndex((u) => u.id === effectiveTargetId);
      if (idx < 0) return { ok: false, status: 404, error: "\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" };
      const target = db.users[idx];
      if (effectiveTargetId === actingUser.id) {
        if (!verifyPinConstantTime(String(currentPin || "").trim(), target.pin.trim())) {
          return { ok: false, status: 401, error: "\u0631\u0645\u0632 \u0627\u0644\u062F\u062E\u0648\u0644 \u0627\u0644\u062D\u0627\u0644\u064A \u063A\u064A\u0631 \u0635\u062D\u064A\u062D" };
        }
      }
      const nextUsers = db.users.map(
        (u) => u.id === effectiveTargetId ? { ...u, pin: cleanNew } : u
      );
      db = { ...db, users: nextUsers, updatedAt: Date.now() };
      writeDatabase(db);
      await flushPosOnlyToSupabase(prev, db);
      return { ok: true };
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ ok: false, error: outcome.error });
      return;
    }
    res.json({ ok: true });
  });
  app2.get("/api/pos/state", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db);
    if (!actingUser) return;
    res.json(sanitizePosStateForUser(db));
  });
  app2.put("/api/pos/state", async (req, res) => {
    const preDb = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, preDb);
    if (!actingUser) return;
    const incoming = req.body;
    if (!incoming || !Array.isArray(incoming.products) || !incoming.activeInvoice) {
      res.status(400).json({ error: "Invalid POS state payload" });
      return;
    }
    const result = await withStoreMutationLock(async () => {
      const prev = readDatabase();
      const currentActor = normalizeUserPermissions(
        prev.users.find((u) => u.id === actingUser.id) || actingUser
      );
      let nextUsers = prev.users;
      if (Array.isArray(incoming.users)) {
        if (!currentActor.canManageUsers) {
          if (incoming.users.length !== prev.users.length) {
            return { ok: false, status: 403, error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u0628\u062A\u0639\u062F\u064A\u0644 \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u064A\u0646" };
          }
          const prevById = new Map(prev.users.map((u) => [u.id, u]));
          for (const iu of incoming.users) {
            const pu = prevById.get(iu.id);
            if (!pu || !isSameUserStructureExceptPin(iu, pu)) {
              return { ok: false, status: 403, error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u0628\u062A\u0639\u062F\u064A\u0644 \u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u064A\u0646" };
            }
          }
          nextUsers = prev.users;
        } else {
          const prevById = new Map(prev.users.map((u) => [u.id, u]));
          nextUsers = incoming.users.map((iu) => {
            const norm = normalizeUserPermissions(iu);
            const prevU = prevById.get(norm.id);
            const cleanPin = norm.pin && norm.pin.trim() ? norm.pin.trim() : prevU?.pin || "1234";
            return { ...norm, pin: cleanPin };
          });
        }
      }
      let nextSettings = prev.settings;
      if (incoming.settings && typeof incoming.settings === "object") {
        if (!currentActor.canManageSettings) {
          for (const key of PROTECTED_SETTINGS_KEYS) {
            if (key in incoming.settings && incoming.settings[key] !== void 0 && incoming.settings[key] !== prev.settings[key]) {
              return { ok: false, status: 403, error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u0628\u062A\u0639\u062F\u064A\u0644 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0645\u0646\u0638\u0648\u0645\u0629" };
            }
          }
          nextSettings = {
            ...prev.settings,
            soundAlerts: typeof incoming.settings.soundAlerts === "boolean" ? incoming.settings.soundAlerts : prev.settings.soundAlerts,
            pushNotifications: typeof incoming.settings.pushNotifications === "boolean" ? incoming.settings.pushNotifications : prev.settings.pushNotifications,
            printerPaperWidth: incoming.settings.printerPaperWidth === "58mm" || incoming.settings.printerPaperWidth === "80mm" ? incoming.settings.printerPaperWidth : prev.settings.printerPaperWidth,
            autoPrintOnSale: typeof incoming.settings.autoPrintOnSale === "boolean" ? incoming.settings.autoPrintOnSale : prev.settings.autoPrintOnSale,
            openCashDrawerOnPrint: typeof incoming.settings.openCashDrawerOnPrint === "boolean" ? incoming.settings.openCashDrawerOnPrint : prev.settings.openCashDrawerOnPrint,
            scannerBeepEnabled: typeof incoming.settings.scannerBeepEnabled === "boolean" ? incoming.settings.scannerBeepEnabled : prev.settings.scannerBeepEnabled
          };
        } else {
          nextSettings = { ...prev.settings, ...incoming.settings };
        }
      }
      db = {
        ...prev,
        ...incoming,
        users: nextUsers,
        settings: nextSettings,
        updatedAt: Date.now()
      };
      writeDatabase(db);
      await flushPosOnlyToSupabase(prev, db);
      return { ok: true, updatedAt: db.updatedAt };
    });
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, updatedAt: result.updatedAt });
  });
  app2.post("/api/pos/reset", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageUsers && u.canManageSettings,
      "\u0625\u0639\u0627\u062F\u0629 \u0636\u0628\u0637 \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0645\u062A\u0627\u062D\u0629 \u0644\u0644\u0645\u062F\u064A\u0631 \u0627\u0644\u0639\u0627\u0645 \u0641\u0642\u0637"
    );
    if (!actingUser) return;
    await withStoreMutationLock(async () => {
      const prev = readDatabase();
      db = createSeedDatabase();
      writeDatabase(db);
      await flushPosOnlyToSupabase(prev, db);
    });
    res.json(sanitizePosStateForUser(db));
  });
  app2.get("/api/pos/summary", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canViewFinancials || u.canViewProfits,
      "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u0627\u0637\u0644\u0627\u0639 \u0639\u0644\u0649 \u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631 \u0627\u0644\u0645\u0627\u0644\u064A\u0629"
    );
    if (!actingUser) return;
    res.json(calculateFinancialSummary(db));
  });
  app2.get("/api/pos/products", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db);
    if (!actingUser) return;
    res.json(db.products);
  });
  app2.post("/api/pos/products", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageInventory,
      "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0623\u0635\u0646\u0627\u0641 \u0625\u0644\u0649 \u0627\u0644\u0645\u062E\u0632\u0648\u0646"
    );
    if (!actingUser) return;
    const body = req.body;
    if (!body.name || typeof body.price !== "number") {
      res.status(400).json({ error: "Product name and numeric price are required" });
      return;
    }
    const unitPrice = Math.max(0, Number(body.price));
    const product = await withStoreMutationLock(async () => {
      const prev = await pullPosDbWithSupabase(readDatabase());
      const created = {
        id: body.id || `prod-${Date.now()}`,
        name: String(body.name).trim(),
        category: String(body.category || "\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0627\u062A").trim(),
        company: body.company ? String(body.company).trim() : void 0,
        itemType: body.itemType || "goods",
        sku: String(body.sku || `SKU-${Date.now().toString().slice(-4)}`).trim(),
        barcode: String(body.barcode || `628${Date.now().toString().slice(-10)}`).trim(),
        extraBarcodes: Array.isArray(body.extraBarcodes) ? body.extraBarcodes : [],
        hidden: Boolean(body.hidden),
        price: unitPrice,
        wholesalePrice: body.wholesalePrice !== void 0 ? Number(body.wholesalePrice) : void 0,
        minPrice: body.minPrice !== void 0 ? Number(body.minPrice) : void 0,
        costPrice: Math.max(0, Number(body.costPrice ?? unitPrice * 0.65)),
        stock: Number(body.stock ?? 0),
        location: body.location,
        expiryDate: body.expiryDate,
        priceTiers: Array.isArray(body.priceTiers) ? body.priceTiers : [],
        image: body.image,
        isShortcut: Boolean(body.isShortcut)
      };
      db = {
        ...prev,
        products: [created, ...prev.products.filter((p) => p.id !== created.id)],
        updatedAt: Date.now()
      };
      writeDatabase(db);
      await flushPosOnlyToSupabase(prev, db);
      return created;
    });
    res.status(201).json(product);
  });
  app2.patch("/api/pos/products/:id", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageInventory,
      "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0623\u0635\u0646\u0627\u0641"
    );
    if (!actingUser) return;
    const { id } = req.params;
    const raw = req.body || {};
    const patch = {};
    const parseNonNegNum = (v) => {
      const n = typeof v === "number" ? v : Number(v);
      return Number.isFinite(n) && n >= 0 ? n : null;
    };
    if (typeof raw.name === "string") {
      const trimmed = raw.name.trim();
      if (!trimmed) {
        res.status(400).json({ error: "\u0627\u0633\u0645 \u0627\u0644\u0635\u0646\u0641 \u0644\u0627 \u064A\u0645\u0643\u0646 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0641\u0627\u0631\u063A\u0627\u064B" });
        return;
      }
      patch.name = trimmed;
    }
    if (typeof raw.category === "string") patch.category = raw.category.trim() || "\u0639\u0627\u0645";
    if (typeof raw.company === "string") patch.company = raw.company.trim() || void 0;
    if (typeof raw.sku === "string") patch.sku = raw.sku.trim();
    if (typeof raw.barcode === "string") patch.barcode = raw.barcode.trim();
    if (typeof raw.location === "string") patch.location = raw.location.trim() || void 0;
    if (typeof raw.expiryDate === "string") patch.expiryDate = raw.expiryDate.trim() || void 0;
    if (typeof raw.image === "string") patch.image = raw.image.trim() || void 0;
    if (raw.itemType === "goods" || raw.itemType === "service") patch.itemType = raw.itemType;
    if (typeof raw.hidden === "boolean") patch.hidden = raw.hidden;
    if (typeof raw.isShortcut === "boolean") patch.isShortcut = raw.isShortcut;
    if (Array.isArray(raw.extraBarcodes)) {
      patch.extraBarcodes = raw.extraBarcodes.filter((b) => typeof b === "string" && b.trim().length > 0).map((b) => b.trim());
    }
    if (Array.isArray(raw.priceTiers)) {
      patch.priceTiers = raw.priceTiers.filter(
        (t) => Boolean(t) && typeof t === "object" && Number.isFinite(Number(t.minQty)) && Number(t.minQty) > 0 && Number.isFinite(Number(t.price)) && Number(t.price) >= 0
      ).map((t) => ({
        minQty: Math.trunc(Number(t.minQty)),
        price: Number(Number(t.price).toFixed(2))
      }));
    }
    const numericChecks = [
      ["price", false],
      ["costPrice", false],
      ["stock", true],
      ["wholesalePrice", false],
      ["minPrice", false],
      ["lastCost", false],
      ["avgCost", false]
    ];
    for (const [key, isInt] of numericChecks) {
      if (raw[key] === void 0) continue;
      if (raw[key] === null && (key === "wholesalePrice" || key === "minPrice" || key === "lastCost" || key === "avgCost")) {
        patch[key] = void 0;
        continue;
      }
      const parsed = parseNonNegNum(raw[key]);
      if (parsed === null) {
        res.status(400).json({ error: `\u0642\u064A\u0645\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 \u0644\u0644\u062D\u0642\u0644 ${key}` });
        return;
      }
      patch[key] = isInt ? Math.trunc(parsed) : Number(parsed.toFixed(2));
    }
    const updated = await withStoreMutationLock(async () => {
      const prev = await pullPosDbWithSupabase(readDatabase());
      const idx = prev.products.findIndex((p) => p.id === id);
      if (idx < 0) return null;
      const nextProducts = prev.products.map(
        (p) => p.id === id ? { ...p, ...patch, id } : p
      );
      db = { ...prev, products: nextProducts, updatedAt: Date.now() };
      writeDatabase(db);
      await flushPosOnlyToSupabase(prev, db);
      return nextProducts[idx];
    });
    if (!updated) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    res.json(updated);
  });
  app2.delete("/api/pos/products/:id", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageInventory,
      "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u062D\u0630\u0641 \u0627\u0644\u0623\u0635\u0646\u0627\u0641"
    );
    if (!actingUser) return;
    const { id } = req.params;
    await withStoreMutationLock(async () => {
      const prev = await pullPosDbWithSupabase(readDatabase());
      await pullShopDbWithSupabase(true);
      db = {
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
        updatedAt: Date.now()
      };
      writeDatabase(db);
      const removedListingId = removeShopListingForDeletedProduct(id);
      await flushPosOnlyToSupabase(prev, db);
      if (removedListingId) {
        await deleteShopListingFromSupabase(removedListingId);
      }
    });
    res.json({ ok: true });
  });
  app2.get("/api/pos/shop-products-search", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;
    const q = typeof req.query.q === "string" ? req.query.q : "";
    await pullShopDbWithSupabase(true);
    res.json({
      ok: true,
      products: searchPosProductsForShop(db, q)
    });
  });
  app2.get("/api/pos/shop-listings", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;
    await pullShopDbWithSupabase(true);
    const listings = getAdminShopListings(db);
    res.json({
      ok: true,
      listings,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: isSupabaseConfigured
    });
  });
  app2.post("/api/pos/shop-listings/publish-all", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;
    const clientProducts = Array.isArray(req.body?.products) ? req.body.products ?? [] : [];
    const result = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      await pullShopDbWithSupabase(true);
      let posMutated = false;
      const prevDbSnapshot = structuredClone(db);
      if (clientProducts.length > 0) {
        const existingIds = new Set(db.products.map((p) => p.id));
        const missingFromServer = clientProducts.filter(
          (cp) => cp && typeof cp.id === "string" && !existingIds.has(cp.id)
        );
        if (missingFromServer.length > 0) {
          db.products = [...missingFromServer, ...db.products];
          writeDatabase(db);
          posMutated = true;
        }
      }
      const out = publishAllMissingPosListings(db);
      const syncStatus = await flushMirrorToSupabase(posMutated ? prevDbSnapshot : db, db, {
        syncPos: posMutated
      });
      return { ...out, syncStatus };
    });
    res.json({
      ok: true,
      createdCount: result.createdCount,
      listings: result.listings,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: result.syncStatus.listingsSynced,
      cloudWarning: result.syncStatus.warning
    });
  });
  app2.get("/api/pos/shop-config", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db);
    if (!actingUser) return;
    await pullShopDbWithSupabase(true);
    const config2 = getStorefrontConfig();
    res.json({
      ok: true,
      config: config2,
      supabaseConfigured: isSupabaseConfigured
    });
  });
  app2.put("/api/pos/shop-config", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageInventory || u.canManageSettings,
      "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u062A\u0639\u062F\u064A\u0644 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0645\u062A\u062C\u0631 \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A"
    );
    if (!actingUser) return;
    const patch = req.body || {};
    const result = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      await pullShopDbWithSupabase(true);
      const config2 = updateStorefrontConfig(patch);
      const syncStatus = await flushMirrorToSupabase(db, db);
      return { config: config2, syncStatus };
    });
    res.json({
      ok: true,
      config: result.config,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: result.syncStatus.cloudSynced,
      cloudWarning: result.syncStatus.warning
    });
  });
  app2.post("/api/pos/shop-listings/bulk-action", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;
    const body = req.body || {};
    if (body.action !== "publish_drafts" && body.action !== "hide_out_of_stock" && body.action !== "reorder") {
      res.status(400).json({ ok: false, message: "\u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u0627\u0644\u062C\u0645\u0627\u0639\u064A \u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645" });
      return;
    }
    const result = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      await pullShopDbWithSupabase(true);
      const out = bulkUpdateShopListings(db, body.action, body.orderedIds);
      const syncStatus = await flushMirrorToSupabase(db, db);
      return { ...out, syncStatus };
    });
    res.json({
      ok: true,
      affectedCount: result.affectedCount,
      listings: result.listings,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: result.syncStatus.listingsSynced,
      cloudWarning: result.syncStatus.warning
    });
  });
  app2.post("/api/pos/shop-listings", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;
    const body = req.body || {};
    if (!body.productId) {
      res.status(400).json({ ok: false, message: "\u0645\u0639\u0631\u0651\u0641 \u0627\u0644\u0635\u0646\u0641 \u0627\u0644\u0623\u0635\u0644\u064A productId \u0645\u0637\u0644\u0648\u0628" });
      return;
    }
    const result = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      await pullShopDbWithSupabase(true);
      let posMutated = false;
      const prevDbSnapshot = structuredClone(db);
      if (body.productSnapshot && body.productSnapshot.id === body.productId && !db.products.some((p) => p.id === body.productId)) {
        db.products = [body.productSnapshot, ...db.products];
        writeDatabase(db);
        posMutated = true;
      }
      const upserted = upsertShopListing(db, {
        id: body.id,
        productId: body.productId,
        description: body.description,
        categoryOverride: body.categoryOverride,
        images: body.images,
        status: body.status,
        sortOrder: body.sortOrder,
        featured: body.featured,
        badgeText: body.badgeText,
        compareAtPrice: body.compareAtPrice
      });
      if (!upserted.ok) return upserted;
      const syncStatus = await flushMirrorToSupabase(posMutated ? prevDbSnapshot : db, db);
      return { ...upserted, syncStatus };
    });
    if (!result.ok) {
      res.status(result.status).json({ ok: false, message: result.error });
      return;
    }
    res.status(result.isNew ? 201 : 200).json({
      ok: true,
      listing: result.view,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: result.syncStatus.listingsSynced,
      cloudWarning: result.syncStatus.warning
    });
  });
  app2.patch("/api/pos/shop-listings/:id", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;
    const { id } = req.params;
    const body = req.body || {};
    const result = await withStoreMutationLock(async () => {
      db = await pullPosDbWithSupabase(readDatabase());
      await pullShopDbWithSupabase(true);
      const updated = updateShopListingById(db, id, body);
      if (!updated.ok) return updated;
      const syncStatus = await flushMirrorToSupabase(db, db);
      return { ...updated, syncStatus };
    });
    if (!result.ok) {
      res.status(result.status).json({ ok: false, message: result.error });
      return;
    }
    res.json({
      ok: true,
      listing: result.view,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: result.syncStatus.listingsSynced,
      cloudWarning: result.syncStatus.warning
    });
  });
  app2.delete("/api/pos/shop-listings/:id", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;
    const { id } = req.params;
    const result = await withStoreMutationLock(async () => {
      await pullShopDbWithSupabase(true);
      const deleted = deleteShopListingById(id);
      if (!deleted.ok) return deleted;
      const delStatus = await deleteShopListingFromSupabase(id);
      return { ...deleted, delStatus };
    });
    if (!result.ok) {
      res.status(result.status).json({ ok: false, message: result.error });
      return;
    }
    res.json({
      ok: true,
      deletedId: result.deletedId,
      supabaseConfigured: isSupabaseConfigured,
      cloudSynced: result.delStatus.listingsSynced
    });
  });
  app2.post("/api/pos/smart-analyze-product", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;
    const body = req.body || {};
    if (!body.imageDataUrl || typeof body.imageDataUrl !== "string") {
      res.status(400).json({ ok: false, message: "\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0646\u062A\u062C \u0645\u0637\u0644\u0648\u0628\u0629 \u0644\u0644\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0630\u0643\u064A" });
      return;
    }
    const result = await analyzeProductBoxWithGemini({
      imageDataUrl: body.imageDataUrl,
      detectedBarcode: body.detectedBarcode,
      existingCategories: body.existingCategories
    });
    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        message: result.error,
        detectedBarcode: body.detectedBarcode || ""
      });
      return;
    }
    res.json({
      ok: true,
      product: result.product
    });
  });
  app2.post("/api/pos/shop-images", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db, (u) => u.canManageInventory);
    if (!actingUser) return;
    const { filename, dataUrl } = req.body || {};
    if (!dataUrl || typeof dataUrl !== "string") {
      res.status(400).json({ ok: false, message: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0635\u0648\u0631\u0629 \u0645\u0637\u0644\u0648\u0628\u0629" });
      return;
    }
    const match = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/i.exec(
      dataUrl.trim()
    );
    if (!match) {
      res.status(422).json({
        ok: false,
        message: "\u0635\u064A\u063A\u0629 \u0627\u0644\u0635\u0648\u0631\u0629 \u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645\u0629\u060C \u064A\u064F\u0633\u0645\u062D \u0641\u0642\u0637 \u0628\u0640 JPG \u0623\u0648 PNG \u0623\u0648 WebP \u0623\u0648 GIF"
      });
      return;
    }
    const rawMime = match[1].toLowerCase();
    const mime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
    const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : mime === "image/gif" ? "gif" : "jpg";
    const buffer = Buffer.from(match[2], "base64");
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      res.status(422).json({
        ok: false,
        message: "\u062D\u062C\u0645 \u0627\u0644\u0635\u0648\u0631\u0629 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0628\u0647 (5 \u0645\u064A\u062C\u0627\u0628\u0627\u064A\u062A)"
      });
      return;
    }
    const safeStem = (filename || "product").replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "product";
    const objectName = `${getStoreId()}/${Date.now()}-${crypto3.randomBytes(3).toString("hex")}-${safeStem}.${ext}`;
    const client = getServerSupabaseClient();
    if (client) {
      try {
        const { error: upErr } = await client.storage.from("shop-product-images").upload(objectName, buffer, {
          contentType: mime,
          upsert: false
        });
        if (!upErr) {
          const { data: pubData } = client.storage.from("shop-product-images").getPublicUrl(objectName);
          if (pubData?.publicUrl) {
            res.status(201).json({ ok: true, url: pubData.publicUrl, storage: "supabase" });
            return;
          }
        }
      } catch (err) {
        console.warn("Supabase storage upload fallback:", err instanceof Error ? err.message : err);
      }
    }
    if (!fs2.existsSync(MEDIA_DIR)) {
      fs2.mkdirSync(MEDIA_DIR, { recursive: true });
    }
    const localFileName = `${Date.now()}-${crypto3.randomBytes(4).toString("hex")}-${safeStem}.${ext}`;
    fs2.writeFileSync(path2.join(MEDIA_DIR, localFileName), buffer);
    res.status(201).json({
      ok: true,
      url: `/api/shop/media/${encodeURIComponent(localFileName)}`,
      storage: "local"
    });
  });
  app2.get("/api/shop/media/:file", (req, res) => {
    const cleanFile = path2.basename(req.params.file || "");
    if (!cleanFile || cleanFile.includes("..") || !/\.(?:png|jpe?g|webp|gif)$/i.test(cleanFile)) {
      res.status(400).end();
      return;
    }
    const filePath = path2.join(MEDIA_DIR, cleanFile);
    if (!fs2.existsSync(filePath)) {
      res.status(404).end();
      return;
    }
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.sendFile(filePath);
  });
  app2.get("/api/shop/manifest.webmanifest", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    await pullShopDbWithSupabase(true);
    const reqHost = normalizeHostname(
      req.headers["x-forwarded-host"] || req.headers.host
    );
    const shopBase = getShopBasePath(reqHost);
    const isRootShop = shopBase === "/";
    const cfg = getStorefrontConfig();
    const storeName = cfg.storeNameOverride?.trim() || db.settings.storeName?.trim() || "\u0627\u0644\u0623\u0645\u064A\u0631\u0629 \u0644\u0644\u0647\u0627\u062A\u0641 \u0627\u0644\u0646\u0642\u0627\u0644";
    const fullName = storeName.includes("\u0645\u062A\u062C\u0631") ? storeName : `\u0645\u062A\u062C\u0631 ${storeName}`;
    const shortRaw = fullName.length <= 14 ? fullName : storeName.slice(0, 14);
    const manifestDesc = cfg.storeSubtitleOverride?.trim() || "\u062A\u0633\u0648\u0642 \u0623\u062D\u062F\u062B \u0627\u0644\u0647\u0648\u0627\u062A\u0641 \u0627\u0644\u0630\u0643\u064A\u0629 \u0648\u0627\u0644\u0625\u0643\u0633\u0633\u0648\u0627\u0631\u0627\u062A \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0645\u0639 \u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0644\u062C\u0645\u064A\u0639 \u0627\u0644\u0645\u062F\u0646 \u0627\u0644\u0644\u064A\u0628\u064A\u0629 \u0648\u0627\u0644\u062F\u0641\u0639 \u0639\u0628\u0631 \u0627\u0644\u0645\u062D\u0641\u0638\u0629 \u0648 MyPay.";
    res.status(200).setHeader("Content-Type", "application/manifest+json; charset=utf-8").setHeader("Cache-Control", "no-cache").json({
      id: isRootShop ? "/?app=shop" : "/shop",
      name: fullName,
      short_name: shortRaw,
      description: manifestDesc,
      lang: "ar",
      dir: "rtl",
      theme_color: cfg.primaryColor || "#003D26",
      background_color: cfg.deepColor || "#002A1B",
      display: "standalone",
      orientation: "portrait",
      start_url: shopBase,
      scope: shopBase,
      categories: ["shopping", "lifestyle"],
      icons: [
        {
          src: "/shop-pwa-192x192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any"
        },
        {
          src: "/shop-pwa-512x512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any"
        },
        {
          src: "/shop-pwa-maskable-512x512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable"
        }
      ]
    });
  });
  app2.get("/api/shop/config", (_req, res) => {
    const mypayCfg = getMyPayConfig();
    res.json({
      resalaConfigured: isResalaConfigured(),
      mypayConfigured: isMyPayConfigured(),
      mypayEnv: mypayCfg.env,
      supabaseConfigured: isSupabaseConfigured,
      gateways: Object.entries(MYPAY_GATEWAY_LABELS).map(([alias, label]) => ({
        alias,
        label
      }))
    });
  });
  app2.get("/api/shop/catalog", async (_req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    await pullShopDbWithSupabase(true);
    ensureStarterListings(db);
    res.json({
      ...buildPublicShopCatalog(db),
      supabaseConfigured: isSupabaseConfigured
    });
  });
  app2.post("/api/shop/auth/send-otp", async (req, res) => {
    const { phone } = req.body || {};
    const normalized = normalizeLibyanPhone(String(phone || ""));
    if (!normalized) {
      res.status(422).json({
        ok: false,
        type: "InputValidation",
        message: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0647\u0627\u062A\u0641 \u0644\u064A\u0628\u064A \u0635\u062D\u064A\u062D (091 \u0623\u0648 092 \u0623\u0648 093 \u0623\u0648 094 \u0645\u062A\u0628\u0648\u0639\u0627\u064B \u0628\u0640 7 \u0623\u0631\u0642\u0627\u0645)."
      });
      return;
    }
    await pullShopDbWithSupabase(true);
    const cooldown = canRequestOtp(normalized);
    if (!cooldown.ok) {
      res.status(429).json({
        ok: false,
        type: "RateLimited",
        message: `\u064A\u0631\u062C\u0649 \u0627\u0644\u0627\u0646\u062A\u0638\u0627\u0631 ${cooldown.waitSeconds} \u062B\u0627\u0646\u064A\u0629 \u0642\u0628\u0644 \u0637\u0644\u0628 \u0631\u0645\u0632 \u062A\u062D\u0642\u0642 \u062C\u062F\u064A\u062F.`
      });
      return;
    }
    const resalaRes = await sendResalaPin({
      phone: normalized,
      service_name: process.env.RESALA_SERVICE_NAME || "\u0627\u0644\u0623\u0645\u064A\u0631\u0629",
      len: 6
    });
    if (!resalaRes.ok) {
      const status = resalaRes.error.status >= 400 ? resalaRes.error.status : 502;
      res.status(status).json({
        ok: false,
        type: resalaRes.error.type,
        message: mapResalaErrorToArabic(resalaRes.error),
        errors: resalaRes.error.errors,
        request_id: resalaRes.error.request_id
      });
      return;
    }
    await withStoreMutationLock(async () => {
      saveOtpChallenge(normalized, resalaRes.data.pin, resalaRes.data.id);
      await flushMirrorToSupabase(db, db, { syncPos: false });
    });
    const otpCookieToken = createSignedOtpChallengeToken(normalized, resalaRes.data.pin);
    setShopOtpCookie(req, res, otpCookieToken);
    const shopDb = readShopDb();
    const existingCustomer = shopDb.customers.find(
      (c) => normalizeLibyanPhone(c.phone) === normalized
    );
    res.json({
      ok: true,
      phone: normalized,
      isExistingCustomer: Boolean(existingCustomer),
      senderName: resalaRes.data.sender_name
    });
  });
  app2.post("/api/shop/auth/verify-otp", async (req, res) => {
    const { phone, code, fullName, city, isRegistration } = req.body || {};
    const normalized = normalizeLibyanPhone(String(phone || ""));
    if (!normalized) {
      res.status(422).json({ ok: false, message: "\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D" });
      return;
    }
    const pinCode = String(code || "").trim();
    if (!/^\d{4,6}$/.test(pinCode)) {
      res.status(422).json({ ok: false, message: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u0642\u0642 \u0627\u0644\u0645\u0643\u0648\u0646 \u0645\u0646 \u0623\u0631\u0642\u0627\u0645" });
      return;
    }
    const authResult = await withStoreMutationLock(async () => {
      await pullShopDbWithSupabase(true);
      let verified = verifyOtpChallenge(normalized, pinCode);
      if (!verified.ok && verified.reason === "not_found") {
        const cookies = parseCookies(req.headers.cookie);
        const otpCookie = cookies[SHOP_OTP_COOKIE_NAME];
        if (otpCookie) {
          const cookieCheck = verifySignedOtpChallengeToken(otpCookie, normalized, pinCode);
          if (cookieCheck.ok) {
            verified = { ok: true };
          } else {
            return { ok: false, status: 401, message: cookieCheck.error };
          }
        }
      }
      if (!verified.ok) {
        return { ok: false, status: 401, message: verified.error };
      }
      db = await pullPosDbWithSupabase(readDatabase());
      const prevDbSnapshot = structuredClone(db);
      const upserted = upsertShopCustomerAndLinkPos(normalized, db, {
        fullName,
        city,
        isRegistration
      });
      if (!upserted.ok) {
        return { ok: false, status: 422, message: upserted.error };
      }
      if (upserted.posMutated) {
        writeDatabase(db);
      }
      await flushMirrorToSupabase(prevDbSnapshot, db);
      return { ok: true, upserted };
    });
    if (!authResult.ok) {
      res.status(authResult.status).json({ ok: false, message: authResult.message });
      return;
    }
    clearShopOtpCookie(req, res);
    const sessionToken = createShopSessionToken(authResult.upserted.customer.id);
    setShopSessionCookie(req, res, sessionToken);
    const shopDb = readShopDb();
    const walletTransactions = shopDb.walletTransactions.filter(
      (t) => t.customerId === authResult.upserted.customer.id
    );
    const orders = shopDb.orders.filter(
      (o) => o.customerId === authResult.upserted.customer.id
    );
    res.json({
      ok: true,
      sessionToken,
      isNew: authResult.upserted.isNew,
      customer: authResult.upserted.customer,
      walletTransactions,
      orders
    });
  });
  app2.get("/api/shop/auth/me", async (req, res) => {
    const customerId = resolveAuthenticatedCustomerId(req);
    if (!customerId) {
      res.status(401).json({ ok: false, error: "Unauthenticated" });
      return;
    }
    const shopDb = await pullShopDbWithSupabase(true);
    const customer = shopDb.customers.find((c) => c.id === customerId);
    if (!customer) {
      clearShopSessionCookie(req, res);
      res.status(401).json({ ok: false, error: "Customer session expired" });
      return;
    }
    const walletTransactions = shopDb.walletTransactions.filter(
      (t) => t.customerId === customer.id
    );
    const orders = shopDb.orders.filter((o) => o.customerId === customer.id);
    res.json({ ok: true, customer, walletTransactions, orders });
  });
  app2.post("/api/shop/auth/logout", (req, res) => {
    clearShopSessionCookie(req, res);
    res.json({ ok: true });
  });
  app2.post("/api/shop/wallet/topup", async (req, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      res.status(403).json({ ok: false, message: "\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u0628\u0647" });
      return;
    }
    const customerId = resolveAuthenticatedCustomerId(req);
    if (!customerId) {
      res.status(401).json({ ok: false, message: "\u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0623\u0648\u0644\u0627\u064B \u0644\u0634\u062D\u0646 \u0627\u0644\u0645\u062D\u0641\u0638\u0629" });
      return;
    }
    const { amount, gateway } = req.body || {};
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount < 5 || numAmount > 5e4) {
      res.status(422).json({
        ok: false,
        message: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0642\u064A\u0645\u0629 \u062A\u0639\u0628\u0626\u0629 \u0635\u0627\u0644\u062D\u0629 \u0628\u064A\u0646 5 \u0648 50,000 \u062F.\u0644"
      });
      return;
    }
    const chosenGateway = gateway && VALID_GATEWAYS.has(gateway) ? gateway : "moamalat";
    const prep = await withStoreMutationLock(async () => {
      const shopDb = await pullShopDbWithSupabase(true);
      const customer = shopDb.customers.find((c) => c.id === customerId);
      if (!customer) return null;
      const cfg = getMyPayConfig();
      const pending = createPendingTopup(customer, numAmount, chosenGateway, cfg.env);
      await flushMirrorToSupabase(db, db, { syncPos: false });
      return { customer, pending };
    });
    if (!prep) {
      res.status(401).json({ ok: false, message: "\u0627\u0644\u062C\u0644\u0633\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629" });
      return;
    }
    const shopReturnBase = getShopReturnBase(req);
    const paymentRes = await createMyPayPayment({
      amount: prep.pending.amount,
      custom: prep.pending.custom,
      returnUrl: `${shopReturnBase}?payment=success&kind=topup&custom=${encodeURIComponent(prep.pending.custom)}`,
      cancelUrl: `${shopReturnBase}?payment=cancel&kind=topup&custom=${encodeURIComponent(prep.pending.custom)}`,
      fullName: prep.customer.fullName,
      phone: `0${prep.customer.phone.slice(3)}`,
      paymentGateway: chosenGateway
    });
    if (!paymentRes.ok) {
      await withStoreMutationLock(async () => {
        settleWalletTopupIdempotent({ custom: prep.pending.custom }, "failed");
        await flushMirrorToSupabase(db, db, { syncPos: false });
      });
      res.status(paymentRes.code >= 400 ? paymentRes.code : 502).json({
        ok: false,
        missingConfig: paymentRes.missingConfig,
        message: paymentRes.error
      });
      return;
    }
    await withStoreMutationLock(async () => {
      attachTopupPaymentSession(prep.pending.id, paymentRes.data.token, paymentRes.data.paymentUrl);
      await flushMirrorToSupabase(db, db, { syncPos: false });
    });
    res.json({
      ok: true,
      custom: prep.pending.custom,
      token: paymentRes.data.token,
      paymentUrl: paymentRes.data.paymentUrl,
      environment: paymentRes.data.environment
    });
  });
  app2.post("/api/shop/wallet/reconcile", async (req, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      res.status(403).json({ ok: false, message: "\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u0628\u0647" });
      return;
    }
    const customerId = resolveAuthenticatedCustomerId(req);
    if (!customerId) {
      res.status(401).json({ ok: false, message: "\u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0623\u0648\u0644\u0627\u064B" });
      return;
    }
    const { custom, token } = req.body || {};
    if (!custom && !token) {
      res.status(400).json({ ok: false, message: "\u0645\u0639\u0631\u0651\u0641 \u0627\u0644\u0639\u0645\u0644\u064A\u0629 \u0645\u0637\u0644\u0648\u0628" });
      return;
    }
    await pullShopDbWithSupabase(true);
    const ownedRec = findWalletTopupRecord({ custom, token });
    if (!ownedRec) {
      res.status(404).json({ ok: false, message: "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0637\u0644\u0628 \u0634\u062D\u0646 \u0645\u0637\u0627\u0628\u0642" });
      return;
    }
    if (ownedRec.customerId !== customerId) {
      res.status(403).json({ ok: false, message: "\u0647\u0630\u0647 \u0627\u0644\u0639\u0645\u0644\u064A\u0629 \u0644\u0627 \u062A\u062A\u0628\u0639 \u0644\u062D\u0633\u0627\u0628\u0643" });
      return;
    }
    const statusRes = await getMyPayPaymentStatus({
      custom: ownedRec.custom,
      token: ownedRec.mypayToken || token
    });
    if (!statusRes.ok) {
      res.status(statusRes.code >= 400 ? statusRes.code : 502).json({
        ok: false,
        message: statusRes.error
      });
      return;
    }
    const st = statusRes.data.status;
    if (statusRes.data.currency && statusRes.data.currency.toUpperCase() !== "LYD") {
      res.status(422).json({ ok: false, message: "\u0639\u0645\u0644\u0629 \u0627\u0644\u062F\u0641\u0639 \u063A\u064A\u0631 \u0645\u062A\u0637\u0627\u0628\u0642\u0629 \u0645\u0639 \u0627\u0644\u062F\u064A\u0646\u0627\u0631 \u0627\u0644\u0644\u064A\u0628\u064A" });
      return;
    }
    if (st === "success") {
      const parsedAmount = Number(statusRes.data.amount);
      const verifiedAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : void 0;
      const settled = await withStoreMutationLock(async () => {
        await pullShopDbWithSupabase(true);
        const s = settleWalletTopupIdempotent(
          { custom: statusRes.data.custom || ownedRec.custom, token: statusRes.data.token || token },
          "success",
          {
            trxRef: statusRes.data.trx_ref,
            gateway: statusRes.data.gateway,
            verifiedAmount
          }
        );
        await flushMirrorToSupabase(db, db, { syncPos: false });
        return s;
      });
      if (settled.error) {
        res.status(422).json({ ok: false, message: settled.error });
        return;
      }
      res.json({
        ok: true,
        status: "success",
        newlyCredited: settled.newlyCredited,
        balanceAfter: settled.balanceAfter
      });
      return;
    }
    if (st === "cancelled" || st === "failed" || st === "expired") {
      await withStoreMutationLock(async () => {
        settleWalletTopupIdempotent(
          { custom: statusRes.data.custom || ownedRec.custom, token: statusRes.data.token || token },
          st
        );
        await flushMirrorToSupabase(db, db, { syncPos: false });
      });
    }
    res.json({ ok: true, status: st });
  });
  app2.post("/api/shop/orders", async (req, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      res.status(403).json({ ok: false, message: "\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u0628\u0647" });
      return;
    }
    const customerId = resolveAuthenticatedCustomerId(req);
    if (!customerId) {
      res.status(401).json({ ok: false, message: "\u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0628\u0631\u0642\u0645 \u0647\u0627\u062A\u0641\u0643 \u0623\u0648\u0644\u0627\u064B \u0644\u0625\u062A\u0645\u0627\u0645 \u0627\u0644\u0637\u0644\u0628" });
      return;
    }
    const body = req.body || {};
    const paymentMethod = body.paymentMethod === "wallet" || body.paymentMethod === "mypay" || body.paymentMethod === "cod" ? body.paymentMethod : "cod";
    const orderPlacement = await withStoreMutationLock(async () => {
      const prevShopSnapshot = structuredClone(await pullShopDbWithSupabase(true));
      db = await pullPosDbWithSupabase(readDatabase());
      const prevDbSnapshot = structuredClone(db);
      const placed = placeShopOrder(
        customerId,
        {
          items: body.items ?? [],
          paymentMethod,
          gateway: body.gateway && VALID_GATEWAYS.has(body.gateway) ? body.gateway : "moamalat",
          city: body.city ?? "",
          shippingAddress: body.shippingAddress ?? "",
          notes: body.notes
        },
        db
      );
      if (!placed.ok) {
        return placed;
      }
      if (placed.order.stockDeducted) {
        const rpcCheck = await applySupabaseAtomicStockBatch(
          placed.order.items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
          "deduct"
        );
        if (!rpcCheck.ok) {
          db = prevDbSnapshot;
          writeDatabase(db);
          writeShopDb(prevShopSnapshot);
          return { ok: false, status: 409, error: rpcCheck.error };
        }
      }
      if (placed.posMutated) {
        writeDatabase(db);
      }
      await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: placed.posMutated });
      return placed;
    });
    if (!orderPlacement.ok) {
      res.status(orderPlacement.status).json({ ok: false, message: orderPlacement.error });
      return;
    }
    if (paymentMethod === "mypay") {
      const shopReturnBase = getShopReturnBase(req);
      const mypayRes = await createMyPayPayment({
        amount: orderPlacement.order.grandTotal,
        custom: orderPlacement.order.mypayCustom || orderPlacement.order.id,
        returnUrl: `${shopReturnBase}?payment=success&kind=order&custom=${encodeURIComponent(
          orderPlacement.order.mypayCustom || orderPlacement.order.id
        )}`,
        cancelUrl: `${shopReturnBase}?payment=cancel&kind=order&custom=${encodeURIComponent(
          orderPlacement.order.mypayCustom || orderPlacement.order.id
        )}`,
        fullName: orderPlacement.order.customerName,
        phone: `0${orderPlacement.order.customerPhone.slice(3)}`,
        paymentGateway: orderPlacement.order.gateway || "moamalat"
      });
      if (!mypayRes.ok) {
        await withStoreMutationLock(async () => {
          db = await pullPosDbWithSupabase(readDatabase());
          const prevDbSnapshot = structuredClone(db);
          const settled = settleShopOrderPaymentIdempotent(
            { custom: orderPlacement.order.mypayCustom || orderPlacement.order.id },
            "failed",
            db
          );
          if (settled.posMutated) {
            writeDatabase(db);
          }
          await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: settled.posMutated });
        });
        res.status(mypayRes.code >= 400 ? mypayRes.code : 502).json({
          ok: false,
          missingConfig: mypayRes.missingConfig,
          message: mypayRes.error
        });
        return;
      }
      await withStoreMutationLock(async () => {
        attachOrderMyPaySession(orderPlacement.order.id, mypayRes.data.token);
        await flushMirrorToSupabase(db, db, { syncPos: false });
      });
      res.status(201).json({
        ok: true,
        order: { ...orderPlacement.order, mypayToken: mypayRes.data.token },
        paymentUrl: mypayRes.data.paymentUrl,
        token: mypayRes.data.token
      });
      return;
    }
    const orderTemplateId = (process.env.RESALA_TEMPLATE_ORDER_ID || "").trim();
    if (orderTemplateId && isResalaConfigured()) {
      void sendResalaTemplate({
        sms_template_id: orderTemplateId,
        records: [
          {
            phone: orderPlacement.order.customerPhone,
            $1: orderPlacement.order.orderNumber,
            $2: orderPlacement.order.customerName,
            $3: orderPlacement.order.grandTotal.toFixed(2)
          }
        ]
      });
    }
    const shopDb = readShopDb();
    const updatedCustomer = shopDb.customers.find((c) => c.id === customerId);
    res.status(201).json({
      ok: true,
      order: orderPlacement.order,
      customer: updatedCustomer,
      walletTransactions: shopDb.walletTransactions.filter((t) => t.customerId === customerId)
    });
  });
  app2.post("/api/shop/orders/reconcile", async (req, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      res.status(403).json({ ok: false, message: "\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u0628\u0647" });
      return;
    }
    const customerId = resolveAuthenticatedCustomerId(req);
    if (!customerId) {
      res.status(401).json({ ok: false, message: "\u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0623\u0648\u0644\u0627\u064B" });
      return;
    }
    const { custom, token } = req.body || {};
    if (!custom && !token) {
      res.status(400).json({ ok: false, message: "\u0645\u0639\u0631\u0651\u0641 \u0627\u0644\u0637\u0644\u0628 \u0645\u0637\u0644\u0648\u0628" });
      return;
    }
    await pullShopDbWithSupabase(true);
    const ownedOrder = findShopOrderByLookup({ custom, token });
    if (!ownedOrder) {
      res.status(404).json({ ok: false, message: "\u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" });
      return;
    }
    if (ownedOrder.customerId !== customerId) {
      res.status(403).json({ ok: false, message: "\u0647\u0630\u0627 \u0627\u0644\u0637\u0644\u0628 \u0644\u0627 \u064A\u062A\u0628\u0639 \u0644\u062D\u0633\u0627\u0628\u0643" });
      return;
    }
    const statusRes = await getMyPayPaymentStatus({
      custom: ownedOrder.mypayCustom || custom,
      token: ownedOrder.mypayToken || token
    });
    if (!statusRes.ok) {
      res.status(statusRes.code >= 400 ? statusRes.code : 502).json({
        ok: false,
        message: statusRes.error
      });
      return;
    }
    if (statusRes.data.currency && statusRes.data.currency.toUpperCase() !== "LYD") {
      res.status(422).json({ ok: false, message: "\u0639\u0645\u0644\u0629 \u0627\u0644\u062F\u0641\u0639 \u063A\u064A\u0631 \u0645\u062A\u0637\u0627\u0628\u0642\u0629" });
      return;
    }
    const st = statusRes.data.status;
    if (st === "success" || st === "cancelled" || st === "failed" || st === "expired") {
      const parsedAmount = Number(statusRes.data.amount);
      const verifiedAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : void 0;
      const settled = await withStoreMutationLock(async () => {
        await pullShopDbWithSupabase(true);
        db = await pullPosDbWithSupabase(readDatabase());
        const prevDbSnapshot = structuredClone(db);
        const s = settleShopOrderPaymentIdempotent(
          {
            custom: statusRes.data.custom || ownedOrder.mypayCustom || custom,
            token: statusRes.data.token || ownedOrder.mypayToken || token
          },
          st,
          db,
          { verifiedAmount }
        );
        if (s.posMutated && s.order?.stockDeducted) {
          const rpcCheck = await applySupabaseAtomicStockBatch(
            s.order.items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
            "deduct"
          );
          if (!rpcCheck.ok) {
            db = prevDbSnapshot;
            writeDatabase(db);
            const refundedOrder = refundOrderOnStockFailure(s.order.id, rpcCheck.error);
            await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: false });
            return {
              settled: false,
              posMutated: false,
              order: refundedOrder ?? s.order,
              error: "\u0646\u0641\u062F\u062A \u0627\u0644\u0643\u0645\u064A\u0629 \u0623\u062B\u0646\u0627\u0621 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062F\u0641\u0639\u061B \u062A\u0645 \u062A\u062D\u0648\u064A\u0644 \u0642\u064A\u0645\u0629 \u0627\u0644\u0637\u0644\u0628 \u062A\u0644\u0642\u0627\u0626\u064A\u0627\u064B \u0625\u0644\u0649 \u0631\u0635\u064A\u062F \u0645\u062D\u0641\u0638\u062A\u0643."
            };
          }
        }
        if (s.posMutated) {
          writeDatabase(db);
        }
        await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: s.posMutated });
        return s;
      });
      if (settled.error && !settled.settled) {
        res.status(409).json({ ok: false, status: st, message: settled.error, order: settled.order });
        return;
      }
      res.json({ ok: true, status: st, order: settled.order });
      return;
    }
    res.json({ ok: true, status: st });
  });
  app2.get("/api/shop/orders", async (req, res) => {
    const customerId = resolveAuthenticatedCustomerId(req);
    if (!customerId) {
      res.status(401).json({ ok: false, message: "\u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644" });
      return;
    }
    const shopDb = await pullShopDbWithSupabase(true);
    res.json({
      ok: true,
      orders: shopDb.orders.filter((o) => o.customerId === customerId)
    });
  });
  app2.post("/api/mypay/webhook", async (req, res) => {
    const rawBody = req.rawBody;
    const signature = req.headers["x-mypay-signature"];
    const cfg = getMyPayConfig();
    if (!cfg.webhookSecret) {
      res.status(503).json({ error: "MYPAY_WEBHOOK_SECRET not configured" });
      return;
    }
    if (!rawBody || !verifyMyPayWebhookSignature(rawBody, signature, cfg.webhookSecret)) {
      res.status(401).json({ error: "Invalid X-MyPay-Signature" });
      return;
    }
    const payload = req.body || {};
    if (payload.currency && String(payload.currency).trim().toUpperCase() !== "LYD") {
      res.status(422).json({ error: "Invalid payment currency; expected LYD" });
      return;
    }
    const custom = String(payload.custom || "");
    const token = String(payload.token || "");
    const parsedWebhookAmount = typeof payload.amount === "number" ? payload.amount : typeof payload.amount === "string" && payload.amount.trim() ? Number(payload.amount) : NaN;
    const verifiedAmount = Number.isFinite(parsedWebhookAmount) && parsedWebhookAmount > 0 ? parsedWebhookAmount : void 0;
    const outcome = payload.status === "success" || payload.event === "payment.success" ? "success" : payload.status === "cancelled" || payload.event === "payment.cancelled" ? "cancelled" : payload.status === "expired" || payload.event === "payment.expired" ? "expired" : "failed";
    await withStoreMutationLock(async () => {
      await pullShopDbWithSupabase(true);
      if (custom.startsWith("TOPUP-")) {
        settleWalletTopupIdempotent(
          { custom, token },
          outcome,
          {
            trxRef: payload.trx_ref,
            gateway: payload.gateway,
            verifiedAmount
          }
        );
        await flushMirrorToSupabase(db, db, { syncPos: false });
      } else if (custom.startsWith("ORD-")) {
        db = await pullPosDbWithSupabase(readDatabase());
        const prevDbSnapshot = structuredClone(db);
        const settled = settleShopOrderPaymentIdempotent({ custom, token }, outcome, db, {
          verifiedAmount
        });
        if (settled.posMutated && settled.order?.stockDeducted) {
          const rpcCheck = await applySupabaseAtomicStockBatch(
            settled.order.items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
            "deduct"
          );
          if (!rpcCheck.ok) {
            db = prevDbSnapshot;
            writeDatabase(db);
            refundOrderOnStockFailure(settled.order.id, rpcCheck.error);
            await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: false });
            return;
          }
        }
        if (settled.posMutated) {
          writeDatabase(db);
        }
        await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: settled.posMutated });
      }
    });
    res.status(200).json({ received: true });
  });
  app2.get("/api/pos/shop-orders", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db);
    if (!actingUser) return;
    const shopDb = await pullShopDbWithSupabase(true);
    res.json({
      orders: shopDb.orders,
      customersCount: shopDb.customers.length,
      totalWalletLiability: shopDb.customers.reduce((sum, c) => sum + c.walletBalance, 0)
    });
  });
  app2.patch("/api/pos/shop-orders/:id/status", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(req, res, db);
    if (!actingUser) return;
    const { id } = req.params;
    const { status } = req.body || {};
    const allowed = [
      "pending",
      "preparing",
      "shipped",
      "delivered",
      "cancelled"
    ];
    if (!status || !allowed.includes(status)) {
      res.status(400).json({ ok: false, message: "\u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629" });
      return;
    }
    const result = await withStoreMutationLock(async () => {
      await pullShopDbWithSupabase(true);
      db = await pullPosDbWithSupabase(readDatabase());
      const prevDbSnapshot = structuredClone(db);
      const r = updateShopOrderStatusByPos(id, status, db);
      if (!r.ok) return r;
      if (status === "cancelled" && r.posMutated) {
        await applySupabaseAtomicStockBatch(
          r.order.items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
          "restore"
        );
      } else if (r.stockJustDeducted) {
        const rpcCheck = await applySupabaseAtomicStockBatch(
          r.order.items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
          "deduct"
        );
        if (!rpcCheck.ok) {
          db = prevDbSnapshot;
          writeDatabase(db);
          return { ok: false, status: 409, error: rpcCheck.error };
        }
      }
      if (r.posMutated) {
        writeDatabase(db);
      }
      await flushMirrorToSupabase(prevDbSnapshot, db, { syncPos: r.posMutated });
      return r;
    });
    if (!result.ok) {
      res.status(result.status || 409).json({ ok: false, message: result.error });
      return;
    }
    res.json({ ok: true, order: result.order });
  });
  app2.get("/api/pos/resala/sent-view", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageSettings || u.canManageUsers,
      "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u0627\u0637\u0644\u0627\u0639 \u0639\u0644\u0649 \u0633\u062C\u0644 \u0631\u0633\u0627\u0626\u0644 \u0627\u0644\u0639\u0645\u0644\u0627\u0621"
    );
    if (!actingUser) return;
    const q = typeof req.query.q === "string" ? req.query.q : void 0;
    const filters = typeof req.query.filters === "string" ? req.query.filters : "source:message|pin";
    const page = req.query.page ? Number(req.query.page) : 1;
    const paginate = req.query.paginate ? Number(req.query.paginate) : 20;
    const r = await getResalaSentView({ filters, q, page, paginate });
    if (!r.ok) {
      res.status(r.error.status >= 400 ? r.error.status : 502).json({
        ok: false,
        type: r.error.type,
        message: mapResalaErrorToArabic(r.error)
      });
      return;
    }
    res.json({ ok: true, ...r.data });
  });
  app2.post("/api/pos/resala/send-template", async (req, res) => {
    db = await pullPosDbWithSupabase(readDatabase());
    const actingUser = requirePosAuth(
      req,
      res,
      db,
      (u) => u.canManageSettings || u.canManageUsers,
      "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u0625\u0631\u0633\u0627\u0644 \u0631\u0633\u0627\u0626\u0644 SMS \u0645\u0646 \u0627\u0644\u0645\u0646\u0638\u0648\u0645\u0629"
    );
    if (!actingUser) return;
    const { sms_template_id, records, test, sender, scheduled_at } = req.body || {};
    if (!sms_template_id || !Array.isArray(records) || records.length === 0) {
      res.status(422).json({ ok: false, message: "\u0645\u0639\u0631\u0651\u0641 \u0627\u0644\u0642\u0627\u0644\u0628 \u0648\u0633\u062C\u0644\u0627\u062A \u0627\u0644\u0645\u0633\u062A\u0644\u0645\u064A\u0646 \u0645\u0637\u0644\u0648\u0628\u0629" });
      return;
    }
    const r = await sendResalaTemplate({
      sms_template_id,
      records,
      test,
      sender,
      scheduled_at
    });
    if (!r.ok) {
      res.status(r.error.status >= 400 ? r.error.status : 502).json({
        ok: false,
        type: r.error.type,
        message: mapResalaErrorToArabic(r.error),
        errors: r.error.errors
      });
      return;
    }
    res.status(201).json({ ok: true, result: r.data });
  });
  return app2;
}

// src/server/vercelEntry.ts
var app = null;
var initError = null;
try {
  app = createPosExpressApp();
} catch (err) {
  initError = err instanceof Error ? err.stack || err.message : String(err);
  console.error("Vercel API initialization failed:", initError);
}
var config = {
  api: {
    bodyParser: false
  }
};
function handler(req, res) {
  if (!app) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        ok: false,
        error: "API initialization failed",
        detail: initError
      })
    );
    return;
  }
  return app(req, res);
}
export {
  config,
  handler as default
};
