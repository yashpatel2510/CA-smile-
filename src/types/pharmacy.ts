export type PharmacyPaperSize = "a4" | "a5" | "thermal_80";
export type PharmacyPrintMode = "combined" | "invoice" | "rx";
export type PharmacyInvoiceTemplate = "modern-clinic" | "classic-minimal" | "structured-receipt";
export type PaymentMethod = "Cash" | "UPI" | "Card" | "Split";

export interface PharmacyMedicineBatch {
  id: string;
  batchNumber: string;
  expiryDate: string; // YYYY-MM or YYYY-MM-DD
  qty: number;
  costPrice?: number;
  mrp?: number;
  supplierName?: string;
  receivedAt: string;
}

export interface PharmacyMedicine {
  id: string;
  name: string;
  genericName: string;
  form: string; // e.g., "1 Tab", "1 Cap", "10 ml", "2 puffs", "1 Tube"
  category: string;
  hsnCode: string;
  batchNumber: string;
  expiryDate: string; // YYYY-MM
  batches?: PharmacyMedicineBatch[];
  mrp: number;
  unitPrice: number; // Selling price per unit
  costPrice?: number; // Purchase cost per unit
  packSize?: number; // Units per strip/box (e.g., 10 tabs per strip)
  packLabel?: string; // e.g., "Strip", "Box", "Bottle"
  supplierName?: string;
  reorderQty?: number;
  gstRate: number; // 0, 5, 12, 18
  stockQty: number;
  lowStockThreshold: number;
  morn: boolean;
  noon: boolean;
  night: boolean;
  specialSchedule?: string;
  food: string; // "After food" | "Before food" | "At night" | "As needed"
  durationDays: number;
  instruction: string;
}

export interface PharmacyInvoiceItem {
  id: string;
  medicineId?: string;
  name: string;
  form: string;
  instruction: string;
  morn: boolean;
  noon: boolean;
  night: boolean;
  specialSchedule?: string;
  food: string;
  durationDays: number;
  qty: number;
  unitPrice: number;
  customLineTotal?: number;
  buyOutside?: boolean;
  gstRate: number;
  batchNumber?: string;
  hsnCode?: string;
  returnedQty?: number;
  batchAllocations?: Array<{
    batchId?: string;
    batchNumber: string;
    expiryDate?: string;
    qty: number;
  }>;
}

export interface PharmacyRxKit {
  id: string;
  label: string;
  durationSummary: string;
  medicineIds: string[];
  careInstructions?: string;
}

export interface PharmacySettings {
  clinicName: string;
  clinicAddress: string;
  phone: string;
  whatsappNumber: string;
  logoUrl: string;
  showHeader: boolean;
  showFooter: boolean;
  showLogo: boolean;
  doctorName: string;
  doctorQualification: string;
  doctorSpecialty: string;
  doctorRegNo: string;
  gstin: string;
  drugLicenseNo: string;
  headerBgColor: string;
  headerTextColor: string;
  regBadgeColor: string;
  footerBannerBgColor: string;
  footerHeading: string;
  footerCta: string;
  footerQrPrefix: string;
  footerSubtext: string;
  planTitle: string;
  showSubBar: boolean;
  showPatientAge: boolean;
  showPatientPhone: boolean;
  showSeenOn: boolean;
  showBatchNumber: boolean;
  showDurationBars: boolean;
  showPaymentStatus: boolean;
  showRoundOff: boolean;
  showWhatsappQr: boolean;
  showToothDiagram: boolean;
  showDoctorSignature: boolean;
  signatureUrl?: string;
  signatureLabel?: string;
  showChiefComplaint: boolean;
  showPricesOnRx: boolean;
  showRateColumn: boolean;
  showGstBreakdown: boolean;
  showCareInstructions: boolean;
  showOutsideMedicines?: boolean;
  dotMatrixMode: boolean;
  invoiceTemplate: PharmacyInvoiceTemplate;
  defaultPaperSize: PharmacyPaperSize;
  defaultPrintMode: PharmacyPrintMode;
  invoicePrefix: string;
  nextInvoiceNumber: number;
}

export interface PharmacyInvoice {
  id: string;
  invoiceNumber: string;
  createdAt: string;
  patientName: string;
  uhid: string;
  ageSex: string;
  phone: string;
  seenOn: string;
  vitals: string;
  chiefComplaint: string[];
  diagnosis: string;
  toothNote: string;
  durationSummary: string;
  items: PharmacyInvoiceItem[];
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  gstAmount: number;
  roundOff: number;
  grandTotal: number;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  paymentStatusLabel?: string;
  printMode: PharmacyPrintMode;
  careInstructions?: string;
  signatureUrl?: string;
  signatureLabel?: string;
  customGrandTotal?: number;
  flatDiscountAmount?: number;
  returnedAmount?: number;
  lastReturnedAt?: string;
  notes?: string;
}

export type PharmacyStockMovementType =
  | "PURCHASE"
  | "SALE"
  | "RETURN"
  | "DAMAGE"
  | "ADJUSTMENT";

export interface PharmacyStockMovement {
  id: string;
  medicineId: string;
  medicineName: string;
  type: PharmacyStockMovementType;
  deltaQty: number;
  balanceAfter: number;
  batchNumber?: string;
  expiryDate?: string;
  unitCost?: number;
  supplierName?: string;
  reference?: string;
  note?: string;
  createdAt: string;
}

export interface PharmacyStoreData {
  settings: PharmacySettings;
  medicines: PharmacyMedicine[];
  rxKits: PharmacyRxKit[];
  invoices: PharmacyInvoice[];
  stockMovements?: PharmacyStockMovement[];
}

export const DEFAULT_PHARMACY_SETTINGS: PharmacySettings = {
  clinicName: "CA Smile Dental Clinic",
  clinicAddress: "1st Floor, Labdhi Arcade, Convent Rd, above HDFC Bank/ Krishna Dairy, Bilimora, Gujarat 396321",
  phone: "+91 72260 98074",
  whatsappNumber: "+91 72260 98074",
  logoUrl: "/images/ca-smile-logo-light.webp",
  showHeader: true,
  showFooter: true,
  showLogo: true,
  doctorName: "Dr. DEEP A PATEL",
  doctorQualification: "BDS (DENTAL SURGEON)",
  doctorSpecialty: "General & Dental Medicine",
  doctorRegNo: "DENTAL-SURG-001",
  gstin: "",
  drugLicenseNo: "",
  headerBgColor: "#0b192c",
  headerTextColor: "#ffffff",
  regBadgeColor: "#fbbf24",
  footerBannerBgColor: "#0b192c",
  footerHeading: "Book, ask, or need us sooner?",
  footerCta: "Send Hi on WhatsApp",
  footerQrPrefix: "Send Hi to",
  footerSubtext: "Prepared with CA Smile Dental Clinic",
  planTitle: "Your plan",
  showSubBar: true,
  showPatientAge: true,
  showPatientPhone: true,
  showSeenOn: true,
  showBatchNumber: true,
  showDurationBars: true,
  showPaymentStatus: true,
  showRoundOff: true,
  showWhatsappQr: true,
  showToothDiagram: true,
  showDoctorSignature: true,
  signatureUrl: "",
  signatureLabel: "Authorized Signatory",
  showChiefComplaint: false,
  showPricesOnRx: true,
  showRateColumn: false,
  showGstBreakdown: false,
  showCareInstructions: true,
  showOutsideMedicines: true,
  dotMatrixMode: false,
  invoiceTemplate: "modern-clinic",
  defaultPaperSize: "a4",
  defaultPrintMode: "combined",
  invoicePrefix: "CAS-PH-",
  nextInvoiceNumber: 1001,
};

export const DEFAULT_PHARMACY_RX_KITS: PharmacyRxKit[] = [
  {
    id: "kit-extraction",
    label: "Tooth Extraction Kit",
    durationSummary: "Next 5 days",
    careInstructions:
      "Bite firmly on the gauze pad for 30–45 mins. Do not spit, rinse vigorously, or use a straw for 24 hours. Avoid hot/spicy food today; eat soft cool foods. Start gentle warm salt-water rinses after 24 hours.",
    medicineIds: [
      "med-amoxyclav-625",
      "med-ketorolac-10",
      "med-pantoprazole-40",
      "med-chlorhexidine-mw",
    ],
  },
  {
    id: "kit-rct",
    label: "Root Canal (RCT) Kit",
    durationSummary: "Next 5 days",
    careInstructions:
      "Avoid chewing hard or sticky food on the treated tooth until the permanent crown is placed. Mild tenderness for 24–48 hours is normal; complete the prescribed course.",
    medicineIds: [
      "med-amoxyclav-625",
      "med-aceclo-serratio",
      "med-pantoprazole-40",
    ],
  },
  {
    id: "kit-swelling",
    label: "Wisdom Tooth / Swelling Kit",
    durationSummary: "Next 5 days",
    careInstructions:
      "Apply an ice pack externally (15 mins on / 15 mins off) for the first 24 hours to reduce swelling. Sleep with head slightly elevated and avoid smoking or hot drinks.",
    medicineIds: [
      "med-amoxyclav-625",
      "med-metronidazole-400",
      "med-aceclo-serratio",
      "med-chlorhexidine-mw",
    ],
  },
  {
    id: "kit-pain",
    label: "Pain & Fever Relief Kit",
    durationSummary: "Next 3 days",
    careInstructions:
      "Take medicines after food. Stay hydrated and contact the clinic immediately if swelling increases or pain persists beyond 48 hours.",
    medicineIds: [
      "med-paracetamol-650",
      "med-ketorolac-10",
      "med-pantoprazole-40",
    ],
  },
];

export const DEFAULT_PHARMACY_MEDICINES: PharmacyMedicine[] = [
  {
    id: "med-amoxyclav-625",
    name: "Amoxicillin 500 mg + Clavulanic Acid",
    genericName: "Amoxicillin 500mg + Clavulanate 125mg",
    form: "1 Tab",
    category: "Antibiotic",
    hsnCode: "300410",
    batchNumber: "AMX-26A",
    expiryDate: "2027-11",
    mrp: 24,
    unitPrice: 22,
    gstRate: 0,
    stockQty: 180,
    lowStockThreshold: 30,
    morn: true,
    noon: false,
    night: true,
    food: "After food",
    durationDays: 5,
    instruction: "Complete the full course even if you feel better after two or three days",
  },
  {
    id: "med-paracetamol-650",
    name: "Paracetamol 650mg",
    genericName: "Acetaminophen 650mg",
    form: "1 Tab",
    category: "Analgesic",
    hsnCode: "300490",
    batchNumber: "PCM-26B",
    expiryDate: "2028-04",
    mrp: 4,
    unitPrice: 3.5,
    gstRate: 0,
    stockQty: 300,
    lowStockThreshold: 50,
    morn: true,
    noon: true,
    night: true,
    food: "After food",
    durationDays: 3,
    instruction: "Take with food; stop once the pain or fever settles",
  },
  {
    id: "med-pantoprazole-40",
    name: "Pantoprazole 40mg",
    genericName: "Pantoprazole Sodium 40mg",
    form: "1 Tab",
    category: "Antacid / PPI",
    hsnCode: "300490",
    batchNumber: "PNT-26C",
    expiryDate: "2028-01",
    mrp: 12,
    unitPrice: 10,
    gstRate: 0,
    stockQty: 200,
    lowStockThreshold: 30,
    morn: true,
    noon: false,
    night: false,
    food: "Before food",
    durationDays: 5,
    instruction: "",
  },
  {
    id: "med-ketorolac-10",
    name: "Ketorolac Tromethamine DT 10mg",
    genericName: "Ketorolac 10mg Dispersible",
    form: "1 Tab",
    category: "Dental Pain Relief",
    hsnCode: "300490",
    batchNumber: "KTR-26D",
    expiryDate: "2027-09",
    mrp: 15,
    unitPrice: 14,
    gstRate: 0,
    stockQty: 140,
    lowStockThreshold: 25,
    morn: true,
    noon: false,
    night: true,
    food: "After food",
    durationDays: 3,
    instruction: "Dissolve in half glass of water or chew after meals for severe toothache",
  },
  {
    id: "med-metronidazole-400",
    name: "Metronidazole 400mg",
    genericName: "Metronidazole 400mg",
    form: "1 Tab",
    category: "Antibiotic",
    hsnCode: "300420",
    batchNumber: "MTZ-26E",
    expiryDate: "2027-12",
    mrp: 3.5,
    unitPrice: 3,
    gstRate: 0,
    stockQty: 220,
    lowStockThreshold: 40,
    morn: true,
    noon: true,
    night: true,
    food: "After food",
    durationDays: 5,
    instruction: "Avoid alcohol during course and 48 hours after completion",
  },
  {
    id: "med-chlorhexidine-mw",
    name: "Chlorhexidine 0.2% Mouthwash (100ml)",
    genericName: "Chlorhexidine Gluconate 0.2% w/v",
    form: "10 ml",
    category: "Oral Rinse",
    hsnCode: "330690",
    batchNumber: "CHX-26F",
    expiryDate: "2028-06",
    mrp: 115,
    unitPrice: 110,
    gstRate: 0,
    stockQty: 65,
    lowStockThreshold: 12,
    morn: true,
    noon: false,
    night: true,
    food: "After food",
    durationDays: 7,
    instruction: "Swish 10 ml undiluted for 30 seconds after brushing; do not rinse with water",
  },
  {
    id: "med-aceclo-serratio",
    name: "Aceclofenac 100mg + Paracetamol 325mg + Serratiopeptidase 15mg",
    genericName: "Aceclofenac + PCM + Serratiopeptidase",
    form: "1 Tab",
    category: "Anti-inflammatory",
    hsnCode: "300490",
    batchNumber: "APS-26G",
    expiryDate: "2027-10",
    mrp: 16,
    unitPrice: 15,
    gstRate: 0,
    stockQty: 160,
    lowStockThreshold: 30,
    morn: true,
    noon: false,
    night: true,
    food: "After food",
    durationDays: 5,
    instruction: "Reduces post-extraction swelling and pain",
  },
];
