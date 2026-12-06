import type { PermissionAction, PermissionModule, UserRole } from '../types';

export interface SubmenuDef {
  key: string;
  label: string;
  hindi: string;
}

export interface MainMenuDef {
  key: string;
  label: string;
  hindi: string;
  group?: string;
  groupHi?: string;
  module: PermissionModule;
  submenus: SubmenuDef[];
  allowedActions?: PermissionAction[];
}

export const ROLE_MENU_REGISTRY: Record<Exclude<UserRole, 'CUSTOM_EMPLOYEE'>, MainMenuDef[]> = {
  SALESMAN: [
    {
      key: 'SM_DASHBOARD',
      label: 'Dashboard',
      hindi: 'डैशबोर्ड',
      module: 'DASHBOARD',
      submenus: [
        { key: 'SM_DASH_OVERVIEW', label: 'Daily KPIs & Beat Progress', hindi: 'आज की बिक्री व टारगेट' },
        { key: 'SM_DASH_ACTIVITIES', label: 'Recent Activities', hindi: 'हालिया गतिविधियाँ' },
      ],
    },
    {
      key: 'SM_AREAS',
      label: 'Areas, Beats & Villages',
      hindi: 'मेरा क्षेत्र, बीट व गाँव',
      module: 'SHOPKEEPERS',
      submenus: [
        { key: 'SM_AREA_LIST', label: 'My Assigned Areas', hindi: 'मेरे आवंटित क्षेत्र (Areas)' },
        { key: 'SM_BEAT_LIST', label: 'My Beats & Schedule', hindi: 'मेरी बीट व शेड्यूल' },
        { key: 'SM_VILLAGE_LIST', label: 'My Villages & Shops', hindi: 'मेरे गाँव व दुकानें' },
      ],
    },
    {
      key: 'SM_SHOPS',
      label: 'Shop Management',
      hindi: 'दुकान प्रबंधन',
      module: 'SHOPKEEPERS',
      submenus: [
        { key: 'SM_SHOPS_ALL', label: 'All Assigned Shops', hindi: 'सभी आवंटित दुकानें' },
        { key: 'SM_SHOPS_INACTIVE', label: 'Inactive Shops (Follow-up)', hindi: 'निष्क्रिय दुकानें' },
        { key: 'SM_SHOPS_NEW', label: 'New Shop Request', hindi: 'नई दुकान अनुरोध' },
        { key: 'SM_SHOPS_UPDATE', label: 'Update Shop Details Request', hindi: 'दुकान सुधार अनुरोध' },
      ],
    },
    {
      key: 'SM_ALL_SHOPS',
      label: 'ALL SHOPS',
      hindi: 'सभी दुकानें (डायरेक्ट/आउट-ऑफ़-बीट)',
      module: 'SHOPKEEPERS',
      submenus: [
        { key: 'SM_ALL_SHOPS_DIR', label: 'All Approved Shops & Outside Beat Orders', hindi: 'सभी स्वीकृत दुकानें व डायरेक्ट/आउटसाइड बीट ऑर्डर' },
      ],
    },
    {
      key: 'SM_ORDERS',
      label: 'Order Management',
      hindi: 'ऑर्डर प्रबंधन',
      module: 'ORDERS',
      submenus: [
        { key: 'SM_ORD_CREATE', label: 'Create New Order', hindi: 'नया ऑर्डर बनाएं' },
        { key: 'SM_ORD_PHOTO', label: 'Photo Order Upload', hindi: 'फोटो ऑर्डर अपलोड' },
        { key: 'SM_ORD_QUICK', label: 'Quick Order', hindi: 'त्वरित ऑर्डर' },
        { key: 'SM_ORD_REPEAT', label: 'Repeat Previous Order', hindi: 'पिछला ऑर्डर दोहराएं' },
        { key: 'SM_ORD_LIST', label: 'Orders (Draft/Pending/Approved/Rejected)', hindi: 'सभी ऑर्डर व स्थिति' },
        { key: 'SM_ORD_TRACK', label: 'Order Tracking & Cancel Request', hindi: 'ऑर्डर ट्रैकिंग व रद्द अनुरोध' },
      ],
    },
    {
      key: 'SM_CATALOGUE',
      label: 'Catalogue',
      hindi: 'उत्पाद कैटलॉग',
      module: 'ORDERS',
      submenus: [
        { key: 'SM_CAT_VIEW', label: 'View & Download Product Catalogue', hindi: 'उत्पाद कैटलॉग देखें व डाउनलोड करें' },
      ],
    },
    {
      key: 'SM_VISITS',
      label: 'Visit Management',
      hindi: 'विज़िट प्रबंधन',
      module: 'SHOPKEEPERS',
      submenus: [
        { key: 'SM_VIS_TODAY', label: "Today's Visits", hindi: 'आज की विज़िट' },
        { key: 'SM_VIS_PENDING', label: 'Pending Visits', hindi: 'लंबित विज़िट' },
        { key: 'SM_VIS_COMPLETED', label: 'Completed Visits', hindi: 'पूर्ण विज़िट' },
        { key: 'SM_VIS_START', label: 'Start / Check-in Visit (GPS & Photo)', hindi: 'दुकान विज़िट चेक-इन' },
        { key: 'SM_VIS_OUTCOME', label: 'Shop Closed / Not Available / Nil', hindi: 'दुकान बंद / नो ऑर्डर' },
        { key: 'SM_VIS_HISTORY', label: 'Visit History', hindi: 'विज़िट इतिहास' },
        { key: 'SM_VIS_SUMMARY', label: 'Daily Visit Summary', hindi: 'दैनिक विज़िट सारांश' },
      ],
    },
    {
      key: 'SM_COLLECT_PAYMENT',
      label: 'COLLECT PAYMENT',
      hindi: 'पेमेंट कलेक्शन (नकद / रसीद / ऑनलाइन QR)',
      module: 'FINANCE',
      submenus: [
        { key: 'SM_PAY_CASH', label: 'Cash Collection (Hard Copy / System Receipt)', hindi: 'नकद कलेक्शन व रसीद बुक' },
        { key: 'SM_PAY_QR', label: 'Online Dynamic QR Payment', hindi: 'ऑनलाइन डायनामिक QR पेमेंट' },
      ],
    },
    {
      key: 'SM_DAILY_CLOSING',
      label: 'My Daily Report / Day Closing',
      hindi: 'मेरी दैनिक रिपोर्ट व डे क्लोज़िंग',
      module: 'FINANCE',
      submenus: [
        { key: 'SM_DC_SUMMARY', label: 'Daily Report, Cash vs Online & Handover', hindi: 'दैनिक रिपोर्ट, नकद व हैंडओवर' },
      ],
    },
    {
      key: 'SM_COLLECTION',
      label: 'Collection History & Handover',
      hindi: 'कलेक्शन इतिहास व हैंडओवर',
      module: 'FINANCE',
      submenus: [
        { key: 'SM_COL_ADD', label: 'Quick Collection Ledger', hindi: 'कलेक्शन एंट्री व सूची' },
        { key: 'SM_COL_HISTORY', label: 'Collection History & Mode Filter', hindi: 'कलेक्शन इतिहास' },
        { key: 'SM_COL_PENDING', label: 'Pending Collection & Daily Summary', hindi: 'बकाया व दैनिक सारांश' },
        { key: 'SM_COL_HANDOVER', label: 'Cash Handover to Biller & History', hindi: 'बिलर को कैश हैंडओवर' },
      ],
    },
    {
      key: 'SM_EXPENSES',
      label: 'Expense Management',
      hindi: 'खर्च प्रबंधन',
      module: 'FINANCE',
      submenus: [
        { key: 'SM_EXP_SUBMIT', label: 'Add / Submit Business Expense', hindi: 'नया खर्च दर्ज करें' },
        { key: 'SM_EXP_MY', label: 'My Expenses & Reimbursement Status', hindi: 'मेरे खर्च व भुगतान स्थिति' },
      ],
    },
    {
      key: 'SM_FOLLOWUPS',
      label: 'Follow-up Management',
      hindi: 'फॉलो-अप प्रबंधन',
      module: 'SHOPKEEPERS',
      submenus: [
        { key: 'SM_FU_TODAY', label: "Today's & Pending Follow-ups", hindi: 'आज व लंबित फॉलो-अप' },
        { key: 'SM_FU_HISTORY', label: 'Payment / Order Follow-up History', hindi: 'फॉलो-अप इतिहास' },
      ],
    },
    {
      key: 'SM_REPORTS',
      label: 'Reports',
      hindi: 'रिपोर्ट्स',
      module: 'REPORTS',
      submenus: [
        { key: 'SM_REP_SALES', label: 'Daily / Monthly / Shop-wise Sales', hindi: 'दैनिक व मासिक बिक्री रिपोर्ट' },
        { key: 'SM_REP_OPS', label: 'Collection, Visit, Expense & Target', hindi: 'कलेक्शन, विज़िट व खर्च रिपोर्ट' },
      ],
    },
    {
      key: 'SM_TEAM_CHAT',
      label: 'Monika Team Chat',
      hindi: 'मोनिका टीम चैट',
      module: 'DASHBOARD',
      submenus: [
        { key: 'SM_CHAT_ALL', label: 'Staff Groups, Direct & Order Chats', hindi: 'स्टाफ ग्रुप, 1:1 व ऑर्डर चैट' },
      ],
    },
    {
      key: 'SM_ACCOUNT',
      label: 'My Account',
      hindi: 'मेरा अकाउंट',
      module: 'DASHBOARD',
      submenus: [
        { key: 'SM_ACC_PROFILE', label: 'Profile & Change Password', hindi: 'प्रोफ़ाइल व पासवर्ड' },
        { key: 'SM_ACC_HR', label: 'Attendance, Activity & Support', hindi: 'उपस्थिति, गतिविधि व सहायता' },
      ],
    },
  ],

  DELIVERY_BOY: [
    {
      key: 'DB_DASHBOARD',
      label: 'Dashboard',
      hindi: 'डैशबोर्ड',
      module: 'DASHBOARD',
      submenus: [
        { key: 'DB_DASH_OVERVIEW', label: 'Route KPIs & Pending Handover', hindi: 'आज की डिलीवरी व कैश' },
      ],
    },
    {
      key: 'DB_DELIVERIES',
      label: 'My Deliveries',
      hindi: 'मेरी डिलीवरी',
      module: 'DELIVERY',
      submenus: [
        { key: 'DB_DEL_TODAY', label: "Today's Assigned Deliveries", hindi: 'आज की आवंटित डिलीवरी' },
        { key: 'DB_DEL_ASSIGNED', label: 'My Delivery Route & Areas', hindi: 'मेरा डिलीवरी रूट व क्षेत्र' },
        { key: 'DB_DEL_PENDING', label: 'Pending Deliveries', hindi: 'लंबित डिलीवरी' },
        { key: 'DB_DEL_COMPLETED', label: 'Completed Deliveries', hindi: 'पूर्ण डिलीवरी' },
        { key: 'DB_DEL_FAILED', label: 'Failed / Partial Deliveries', hindi: 'असफल / आंशिक डिलीवरी' },
        { key: 'DB_DEL_MAP', label: 'Map Navigation & Invoice Info', hindi: 'नेविगेशन व बिल विवरण' },
      ],
    },
    {
      key: 'DB_ACTIONS',
      label: 'Delivery Actions',
      hindi: 'डिलीवरी एक्शन',
      module: 'DELIVERY',
      submenus: [
        { key: 'DB_ACT_OTP', label: 'Start / Reached / OTP & POD Confirm', hindi: 'OTP सत्यापन व डिलीवरी फोटो' },
        { key: 'DB_ACT_EXCEPTIONS', label: 'Partial / Failed / Closed / Return', hindi: 'आंशिक / असफल डिलीवरी' },
      ],
    },
    {
      key: 'DB_COLLECTION',
      label: 'Payment Collection',
      hindi: 'पेमेंट कलेक्शन',
      module: 'FINANCE',
      submenus: [
        { key: 'DB_COL_ADD', label: 'Collect Cash / UPI / Bank / Cheque', hindi: 'पेमेंट संग्रह दर्ज करें' },
        { key: 'DB_COL_HISTORY', label: 'Collection History & Pending Handover', hindi: 'संग्रह इतिहास व बकाया' },
      ],
    },
    {
      key: 'DB_EXPENSES',
      label: 'Expense Management',
      hindi: 'डिलीवरी खर्च',
      module: 'FINANCE',
      submenus: [
        { key: 'DB_EXP_SUBMIT', label: 'Add Fuel / Route / Repair Expense', hindi: 'पेट्रोल व रूट खर्च जोड़ें' },
        { key: 'DB_EXP_MY', label: 'My Expenses & Approval Status', hindi: 'मेरे खर्च व भुगतान स्थिति' },
      ],
    },
    {
      key: 'DB_HANDOVER',
      label: 'Cash Handover',
      hindi: 'कैश हैंडओवर',
      module: 'FINANCE',
      submenus: [
        { key: 'DB_HO_SUBMIT', label: 'Submit Daily Cash & Mode Summary', hindi: 'दैनिक कैश जमा करें' },
        { key: 'DB_HO_HISTORY', label: 'Handover History & Short/Excess', hindi: 'हैंडओवर इतिहास' },
      ],
    },
    {
      key: 'DB_CLOSING',
      label: 'My Daily Report / Day Closing',
      hindi: 'मेरी दैनिक रिपोर्ट व डे क्लोज़िंग',
      module: 'DELIVERY',
      submenus: [
        { key: 'DB_CLOSE_FORM', label: 'Daily Closing, Handover & Print PDF', hindi: 'दैनिक क्लोज़िंग, हैंडओवर व प्रिंट रिपोर्ट' },
        { key: 'DB_CLOSE_HISTORY', label: 'Closing History', hindi: 'क्लोज़िंग इतिहास' },
      ],
    },
    {
      key: 'DB_REPORTS',
      label: 'Reports',
      hindi: 'रिपोर्ट्स',
      module: 'REPORTS',
      submenus: [
        { key: 'DB_REP_VIEW', label: 'Delivery, Collection, Expense & Handover Reports', hindi: 'डिलीवरी व खर्च रिपोर्ट्स' },
      ],
    },
    {
      key: 'DB_TEAM_CHAT',
      label: 'Monika Team Chat',
      hindi: 'मोनिका टीम चैट',
      module: 'DASHBOARD',
      submenus: [
        { key: 'DB_CHAT_ALL', label: 'Staff Groups, Direct & Order Chats', hindi: 'स्टाफ ग्रुप, 1:1 व ऑर्डर चैट' },
      ],
    },
    {
      key: 'DB_ACCOUNT',
      label: 'My Account',
      hindi: 'मेरा अकाउंट',
      module: 'DASHBOARD',
      submenus: [
        { key: 'DB_ACC_PROFILE', label: 'Profile, Password, Attendance & Support', hindi: 'प्रोफ़ाइल, पासवर्ड व सहायता' },
      ],
    },
  ],

  PACKER: [
    {
      key: 'PK_DASHBOARD',
      label: 'Dashboard',
      hindi: 'डैशबोर्ड',
      module: 'DASHBOARD',
      submenus: [
        { key: 'PK_DASH_OVERVIEW', label: 'Packing Queue & Today Summary', hindi: 'पैकिंग डैशबोर्ड' },
      ],
    },
    {
      key: 'PK_PACKING',
      label: 'Packing Management',
      hindi: 'पैकिंग प्रबंधन',
      module: 'PACKING',
      submenus: [
        { key: 'PK_PACK_QUEUE', label: 'New & In-Progress Orders', hindi: 'पैकिंग के लिए ऑर्डर्स' },
        { key: 'PK_PACK_HISTORY', label: 'Completed Packing History', hindi: 'पूरी पैकिंग का इतिहास' },
      ],
    },
    {
      key: 'PK_EXCEPTIONS',
      label: 'Packing Exceptions',
      hindi: 'पैकिंग समस्या / सुधार',
      module: 'PACKING',
      submenus: [
        { key: 'PK_EXC_CORRECTION', label: 'Shortage, Extra, Wrong, Replacement Request', hindi: 'सुधार व शॉर्टेज अनुरोध' },
        { key: 'PK_EXC_DAMAGE', label: 'Damaged Product & Evidence Photo', hindi: 'डैमेज रिपोर्ट व फोटो' },
      ],
    },
    {
      key: 'PK_SUMMARY',
      label: 'Daily Packing Report',
      hindi: 'दैनिक पैकिंग रिपोर्ट',
      module: 'PACKING',
      submenus: [
        { key: 'PK_SUM_VIEW', label: 'Daily Report, Packages & Packer History', hindi: 'दैनिक रिपोर्ट, पैकेज व पैकर इतिहास' },
      ],
    },
    {
      key: 'PK_WORK',
      label: 'My Work',
      hindi: 'मेरा कार्य',
      module: 'PACKING',
      submenus: [
        { key: 'PK_WRK_TASKS', label: 'Assigned Work & My Performance', hindi: 'आवंटित कार्य व प्रदर्शन' },
      ],
    },
    {
      key: 'PK_EXPENSES',
      label: 'My Expenses',
      hindi: 'मेरे खर्च',
      module: 'FINANCE',
      submenus: [
        { key: 'PK_EXP_MY', label: 'Submit & Track Expenses (If Enabled)', hindi: 'खर्च दर्ज व स्थिति देखें' },
      ],
    },
    {
      key: 'PK_TEAM_CHAT',
      label: 'Monika Team Chat',
      hindi: 'मोनिका टीम चैट',
      module: 'DASHBOARD',
      submenus: [
        { key: 'PK_CHAT_ALL', label: 'Staff Groups, Direct & Order Chats', hindi: 'स्टाफ ग्रुप, 1:1 व ऑर्डर चैट' },
      ],
    },
    {
      key: 'PK_ACCOUNT',
      label: 'My Account',
      hindi: 'मेरा अकाउंट',
      module: 'DASHBOARD',
      submenus: [
        { key: 'PK_ACC_PROFILE', label: 'Profile, Password, Attendance & Support', hindi: 'प्रोफ़ाइल, पासवर्ड व सहायता' },
      ],
    },
  ],

  BILLER: [
    // GROUP 1: ORDER WORKFLOW
    {
      key: 'BL_DASHBOARD',
      label: 'Order Workflow Dashboard',
      hindi: 'ऑर्डर वर्कफ़्लो डैशबोर्ड',
      group: 'ORDER WORKFLOW',
      groupHi: 'ऑर्डर वर्कफ़्लो',
      module: 'DASHBOARD',
      submenus: [
        { key: 'BL_DASH_OVERVIEW', label: 'Stage-wise Order Command Board', hindi: 'चरण-वार ऑर्डर कमांड बोर्ड' },
      ],
    },
    {
      key: 'BL_ORDERS',
      label: 'New & All Orders',
      hindi: 'नए व सभी ऑर्डर्स',
      group: 'ORDER WORKFLOW',
      groupHi: 'ऑर्डर वर्कफ़्लो',
      module: 'ORDERS',
      submenus: [
        { key: 'BL_ORD_ALL', label: 'All Orders (Searchable Overview)', hindi: 'सभी ऑर्डर (खोज व सारांश)' },
        { key: 'BL_ORD_SELF', label: 'New / Pending (Shopkeeper Filter)', hindi: 'नए / लंबित (दुकानदार फ़िल्टर)' },
        { key: 'BL_ORD_PHONE', label: 'New Biller / Counter Order', hindi: 'नया बिलर / काउंटर ऑर्डर' },
        { key: 'BL_ORD_MODS', label: 'Modification & Cancellation Requests', hindi: 'सुधार व रद्द अनुरोध' },
      ],
    },
    {
      key: 'BL_SALESMAN_ORDERS',
      label: 'Salesman-wise Monitor',
      hindi: 'सेल्समैन-वार मॉनिटर',
      group: 'ORDER WORKFLOW',
      groupHi: 'ऑर्डर वर्कफ़्लो',
      module: 'ORDERS',
      submenus: [
        { key: 'BL_SM_PENDING', label: 'Salesman Performance & Orders', hindi: 'सेल्समैन प्रदर्शन व ऑर्डर' },
      ],
    },
    {
      key: 'BL_PACKING',
      label: 'Packing In Progress',
      hindi: 'पैकिंग प्रगति व सेल्फ-पैक',
      group: 'ORDER WORKFLOW',
      groupHi: 'ऑर्डर वर्कफ़्लो',
      module: 'PACKING',
      submenus: [
        { key: 'BL_PACK_COORD', label: 'Packing In Progress Queue', hindi: 'चालू पैकिंग कतार' },
        { key: 'BL_PACK_SELF', label: 'New Orders & Self-Pack Desk', hindi: 'नए ऑर्डर व सेल्फ पैकिंग' },
      ],
    },
    {
      key: 'BL_BILLING',
      label: 'Billing & Ready Bills',
      hindi: 'बिलिंग व तैयार बिल',
      group: 'ORDER WORKFLOW',
      groupHi: 'ऑर्डर वर्कफ़्लो',
      module: 'BILLING',
      submenus: [
        { key: 'BL_BILL_READY', label: 'Packed – Bill Pending & Billing Queue', hindi: 'पैक्ड बिल पेंडिंग व बिलिंग कतार' },
        { key: 'BL_BILL_CORRECTIONS', label: 'Bill Corrections & Credit/Debit Notes', hindi: 'बिल सुधार व क्रेडिट/डेबिट नोट' },
      ],
    },
    {
      key: 'BL_DELIVERY',
      label: 'Delivery & Dispatch',
      hindi: 'डिलीवरी व डिस्पैच',
      group: 'ORDER WORKFLOW',
      groupHi: 'ऑर्डर वर्कफ़्लो',
      module: 'DELIVERY',
      submenus: [
        { key: 'BL_DEL_ASSIGN', label: 'Ready for Delivery & Assigned', hindi: 'डिलीवरी हेतु तैयार व आवंटित' },
        { key: 'BL_DEL_BOYS', label: 'Delivery Boys & Routes', hindi: 'डिलीवरी बॉय व रूट प्रबंधन' },
        { key: 'BL_DEL_TRACK', label: 'Out for Delivery & Delivered', hindi: 'डिलीवरी ट्रैकिंग व पूर्ण ऑर्डर' },
        { key: 'BL_DEL_CLOSING_MON', label: 'Delivery Daily Closing Monitor', hindi: 'डिलीवरी डे क्लोज़िंग मॉनिटर' },
      ],
    },

    // GROUP 2: SHOP MANAGEMENT
    {
      key: 'BL_SHOPKEEPERS',
      label: 'Shopkeeper Management',
      hindi: 'दुकानदार प्रबंधन',
      group: 'SHOP MANAGEMENT',
      groupHi: 'दुकान प्रबंधन',
      module: 'SHOPKEEPERS',
      submenus: [
        { key: 'BL_SHOP_LIST', label: 'Shops, Profile, Ledger & New Order', hindi: 'दुकानें, प्रोफ़ाइल, खाता व नया ऑर्डर' },
      ],
    },
    {
      key: 'BL_ACCOUNT_ADJUSTMENTS',
      label: 'Account Adjustments',
      hindi: 'दुकानदार खाता समायोजन',
      group: 'SHOP MANAGEMENT',
      groupHi: 'दुकान प्रबंधन',
      module: 'FINANCE',
      submenus: [
        { key: 'BL_ACC_ADJ', label: 'Discount, Credit/Debit & Less/Add', hindi: 'छूट, क्रेडिट/डेबिट व कम/अधिक समायोजन' },
      ],
    },
    {
      key: 'BL_TERRITORY',
      label: 'Area, Beat & Village',
      hindi: 'क्षेत्र, बीट व गाँव',
      group: 'SHOP MANAGEMENT',
      groupHi: 'दुकान प्रबंधन',
      module: 'SHOPKEEPERS',
      submenus: [
        { key: 'BL_TERR_ABV', label: 'Area, Beat & Village Management', hindi: 'एरिया, बीट व गाँव प्रबंधन' },
        { key: 'BL_TERR_ASSIGN', label: 'Salesman Area Assignment', hindi: 'सेल्समैन एरिया आवंटन' },
      ],
    },
    {
      key: 'BL_KYC_VERIFICATION',
      label: 'Shopkeeper KYC',
      hindi: 'दुकानदार KYC जांच',
      group: 'SHOP MANAGEMENT',
      groupHi: 'दुकान प्रबंधन',
      module: 'SHOPKEEPERS',
      submenus: [
        { key: 'BL_KYC_QUEUE', label: 'KYC Documents Review & Approvals', hindi: 'दस्तावेज जांच, स्वीकृति व ईमेल' },
      ],
    },
    {
      key: 'BL_EMP_KYC',
      label: 'Employee KYC',
      hindi: 'कर्मचारी KYC जांच',
      group: 'SHOP MANAGEMENT',
      groupHi: 'दुकान प्रबंधन',
      module: 'USERS',
      submenus: [
        { key: 'BL_EMP_KYC_QUEUE', label: 'Staff Identity Documents', hindi: 'कर्मचारी दस्तावेज सत्यापन' },
      ],
    },

    // GROUP 3: COLLECTION & DAYBOOK
    {
      key: 'BL_COLLECTION',
      label: 'Collection Verification',
      hindi: 'कलेक्शन व पेमेंट सत्यापन',
      group: 'COLLECTION & DAYBOOK',
      groupHi: 'कलेक्शन व डे-बुक',
      module: 'FINANCE',
      submenus: [
        { key: 'BL_COL_STAFF', label: 'Salesman, Delivery, Office, UPI & Cheque', hindi: 'सेल्समैन/डिलीवरी/UPI/चेक सत्यापन' },
        { key: 'BL_COL_HANDOVER', label: 'Cash Handover & Discrepancies', hindi: 'कैश हैंडओवर व अंतर जांच' },
        { key: 'BL_COL_RECONCILE', label: 'BUSY Voucher Reconciliation', hindi: 'BUSY वाउचर मिलान' },
      ],
    },
    {
      key: 'BL_DAY_BOOK',
      label: 'Day Book',
      hindi: 'डे बुक',
      group: 'COLLECTION & DAYBOOK',
      groupHi: 'कलेक्शन व डे-बुक',
      module: 'FINANCE',
      submenus: [
        { key: 'BL_DB_LEDGER', label: 'Opening Cash, Receipts & Payments', hindi: 'ओपनिंग कैश, आवक व व्यय' },
      ],
    },
    {
      key: 'BL_CASH_HANDOVER',
      label: 'Cash Handover Desk',
      hindi: 'कैश हैंडओवर डेस्क',
      group: 'COLLECTION & DAYBOOK',
      groupHi: 'कलेक्शन व डे-बुक',
      module: 'FINANCE',
      submenus: [
        { key: 'BL_CH_PENDING', label: 'Verify Declared vs Physical Cash', hindi: 'घोषित बनाम वास्तविक नकद जांच' },
      ],
    },
    {
      key: 'BL_DAILY_CLOSING',
      label: 'Daily Closing Monitor',
      hindi: 'दैनिक क्लोज़िंग मॉनिटर',
      group: 'COLLECTION & DAYBOOK',
      groupHi: 'कलेक्शन व डे-बुक',
      module: 'FINANCE',
      submenus: [
        { key: 'BL_DC_VERIFY', label: 'Salesman & Delivery Boy Closings', hindi: 'कर्मचारी क्लोज़िंग सत्यापन' },
      ],
    },
    {
      key: 'BL_OFFICE_CLOSING',
      label: 'Office Daily Closing',
      hindi: 'कार्यालय दैनिक क्लोज़िंग',
      group: 'COLLECTION & DAYBOOK',
      groupHi: 'कलेक्शन व डे-बुक',
      module: 'FINANCE',
      submenus: [
        { key: 'BL_OC_FORM', label: 'Biller Consolidated Office Closing', hindi: 'समेकित कार्यालय क्लोज़िंग' },
      ],
    },
    {
      key: 'BL_PAYMENT_CONTROL',
      label: 'Payment Control Centre',
      hindi: 'पेमेंट कंट्रोल सेंटर',
      group: 'COLLECTION & DAYBOOK',
      groupHi: 'कलेक्शन व डे-बुक',
      module: 'FINANCE',
      submenus: [
        { key: 'BL_PC_ALL', label: 'Gateway, 24h Queue & Receipts', hindi: 'गेटवे, 24 घंटे कतार व रसीदें' },
      ],
    },
    {
      key: 'BL_EXPENSES',
      label: 'My Expenses',
      hindi: 'मेरे खर्च',
      group: 'COLLECTION & DAYBOOK',
      groupHi: 'कलेक्शन व डे-बुक',
      module: 'FINANCE',
      submenus: [
        { key: 'BL_EXP_SUBMIT', label: 'Submit Office / Utility Expense', hindi: 'ऑफिस खर्च दर्ज करें' },
        { key: 'BL_EXP_MY', label: 'My Expense Status', hindi: 'मेरे खर्च स्थिति' },
      ],
    },
    {
      key: 'BL_EXPENSE_APPROVALS',
      label: 'Expense Approvals',
      hindi: 'खर्च अनुमोदन',
      group: 'COLLECTION & DAYBOOK',
      groupHi: 'कलेक्शन व डे-बुक',
      module: 'FINANCE',
      submenus: [
        { key: 'BL_EXP_APP_PENDING', label: 'Pending Employee Expenses', hindi: 'लंबित कर्मचारी खर्च' },
        { key: 'BL_EXP_APP_REIMBURSE', label: 'Reimbursement History', hindi: 'रीइम्बर्समेंट इतिहास' },
      ],
    },

    // GROUP 4: PRODUCT MANAGEMENT
    {
      key: 'BL_PRODUCTS',
      label: 'Products, Companies & Sort',
      hindi: 'उत्पाद, कंपनी व कस्टम सॉर्ट',
      group: 'PRODUCT MANAGEMENT',
      groupHi: 'उत्पाद प्रबंधन',
      module: 'PRODUCTS',
      submenus: [
        { key: 'BL_PROD_LIST', label: 'Product Master, Company, Stock Adj & Sort', hindi: 'प्रोडक्ट मास्टर, कंपनी, स्टॉक व क्रम' },
      ],
    },
    {
      key: 'BL_STOCK_INWARD',
      label: 'Stock Inward Entry',
      hindi: 'स्टॉक आवक प्रविष्टि',
      group: 'PRODUCT MANAGEMENT',
      groupHi: 'उत्पाद प्रबंधन',
      module: 'PRODUCTS',
      submenus: [
        { key: 'BL_SI_ENTRY', label: 'New Stock Inward & Purchase Rate', hindi: 'नया स्टॉक आवक सत्र' },
        { key: 'BL_SI_LIST', label: 'Submitted Stock Inward History', hindi: 'जमा स्टॉक आवक इतिहास' },
      ],
    },
    {
      key: 'BL_PROFIT_LOSS',
      label: 'Profit & Loss (Gated)',
      hindi: 'लाभ व हानि (अनुमति आधारित)',
      group: 'PRODUCT MANAGEMENT',
      groupHi: 'उत्पाद प्रबंधन',
      module: 'REPORTS',
      submenus: [
        { key: 'BL_PL_VIEW', label: 'Gross & Net Profit Analytics', hindi: 'सकल व शुद्ध लाभ विश्लेषण' },
      ],
    },

    // GROUP 5: REPORTS
    {
      key: 'BL_REPORTS',
      label: '20 Operational Reports',
      hindi: '20 संपूर्ण रिपोर्ट्स',
      group: 'REPORTS',
      groupHi: 'रिपोर्ट्स',
      module: 'REPORTS',
      submenus: [
        { key: 'BL_REP_VIEW', label: 'All 20 Named Reports (PDF / Excel / Print)', hindi: 'सभी 20 रिपोर्ट्स (PDF / Excel / प्रिंट)' },
      ],
    },
    {
      key: 'BL_REPORT_HISTORY',
      label: 'Saved Report History',
      hindi: 'स्थायी रिपोर्ट इतिहास',
      group: 'REPORTS',
      groupHi: 'रिपोर्ट्स',
      module: 'REPORTS',
      submenus: [
        { key: 'BL_RH_ALL', label: 'Archived Snapshots, Closings & Handovers', hindi: 'सुरक्षित रिपोर्ट्स व पुनः प्रिंट' },
      ],
    },

    // GROUP 6: DISCUSSIONS
    {
      key: 'BL_TEAM_CHAT',
      label: 'Pending Discussions & Chat',
      hindi: 'लंबित चर्चा व टीम चैट',
      group: 'DISCUSSIONS',
      groupHi: 'चर्चा व संवाद',
      module: 'DASHBOARD',
      submenus: [
        { key: 'BL_CHAT_ALL', label: 'Order Discussions & Staff Groups', hindi: 'ऑर्डर चर्चा व स्टाफ ग्रुप' },
      ],
    },
    {
      key: 'BL_SUPPORT',
      label: 'Complaints & Notices',
      hindi: 'शिकायत व नोटिस',
      group: 'DISCUSSIONS',
      groupHi: 'चर्चा व संवाद',
      module: 'COMPLAINTS',
      submenus: [
        { key: 'BL_SUP_COMPLAINTS', label: 'Complaints, Notices & Announcements', hindi: 'शिकायत, नोटिस व संदेश' },
      ],
    },
    {
      key: 'BL_LIVE_TRACKING',
      label: 'Live Employee Activity',
      hindi: 'लाइव कर्मचारी गतिविधि',
      group: 'DISCUSSIONS',
      groupHi: 'चर्चा व संवाद',
      module: 'MONITORING',
      submenus: [
        { key: 'BL_TRK_MAP', label: 'Live GPS Map & Field Timeline', hindi: 'लाइव मैप व गतिविधि' },
      ],
    },
    {
      key: 'BL_ACCOUNT',
      label: 'My Account',
      hindi: 'मेरा अकाउंट',
      group: 'DISCUSSIONS',
      groupHi: 'चर्चा व संवाद',
      module: 'DASHBOARD',
      submenus: [
        { key: 'BL_ACC_PROFILE', label: 'Profile, Password & Attendance', hindi: 'प्रोफ़ाइल, पासवर्ड व उपस्थिति' },
      ],
    },
  ],

  ADMIN: [
    {
      key: 'AD_DASHBOARD',
      label: 'Admin Dashboard',
      hindi: 'एडमिन डैशबोर्ड',
      module: 'DASHBOARD',
      submenus: [
        { key: 'AD_DASH_OVERVIEW', label: 'Executive KPIs & Alerts', hindi: 'मुख्य डैशबोर्ड व अलर्ट्स' },
        { key: 'AD_DASH_MONITOR', label: 'Live Operations & Delay Monitor', hindi: 'लाइव मॉनिटरिंग' },
      ],
    },
    {
      key: 'AD_ORDERS',
      label: 'Orders & Billing',
      hindi: 'ऑर्डर, पैकिंग व बिलिंग',
      module: 'ORDERS',
      submenus: [
        { key: 'AD_ORD_ALL', label: 'All Orders & Approvals', hindi: 'सभी ऑर्डर प्रबंधन' },
        { key: 'AD_ORD_PACKING', label: 'Packing & Damage Control', hindi: 'पैकिंग व नुकसान नियंत्रण' },
        { key: 'AD_ORD_DELIVERY', label: 'Delivery Tracking & Proofs', hindi: 'डिलीवरी व OTP मॉनिटर' },
      ],
    },
    {
      key: 'AD_EMPLOYEES',
      label: 'Employee Management',
      hindi: 'कर्मचारी प्रबंधन',
      module: 'USERS',
      submenus: [
        { key: 'AD_EMP_DIR', label: 'Staff Directory & Login Access', hindi: 'कर्मचारी व लॉगिन प्रबंधन' },
        { key: 'AD_EMP_KYC', label: 'Employee KYC & Document Verification', hindi: 'कर्मचारी KYC व दस्तावेज जांच' },
        { key: 'AD_EMP_SALESMEN', label: 'Salesmen, Targets & Visits', hindi: 'सेल्समैन व रूट टारगेट' },
        { key: 'AD_EMP_VILLAGES', label: 'Village & Route Management', hindi: 'गाँव व रूट प्रबंधन' },
        { key: 'AD_EMP_BILLER_PERM', label: 'Biller Work Permissions', hindi: 'बिलर कार्य अधिकार' },
        { key: 'AD_EMP_ATTENDANCE', label: 'Attendance, Leaves & Payroll', hindi: 'हाज़िरी, अवकाश व सैलरी' },
      ],
    },
    {
      key: 'AD_PERMISSIONS',
      label: 'System Control Centre',
      hindi: 'सिस्टम कंट्रोल सेंटर',
      module: 'ROLES',
      submenus: [
        { key: 'AD_PERM_MENUS', label: 'Role & Employee Menus / 14 Actions', hindi: 'रोल व कर्मचारी मेनू अधिकार' },
        { key: 'AD_PERM_GRANULAR', label: 'Field Visibility, Locks & Temp Grants', hindi: 'फील्ड सुरक्षा व अस्थायी अधिकार' },
      ],
    },
    {
      key: 'AD_EXPENSES',
      label: 'Expense & Reimbursement Centre',
      hindi: 'खर्च व रीइम्बर्समेंट केंद्र',
      module: 'FINANCE',
      submenus: [
        { key: 'AD_EXP_APPROVALS', label: 'Approve / Reject Employee Expenses', hindi: 'खर्च अनुमोदन व समीक्षा' },
        { key: 'AD_EXP_REIMBURSE', label: 'Reimbursement Payments', hindi: 'रीइम्बर्समेंट भुगतान' },
        { key: 'AD_EXP_ADD', label: 'Add Direct Business Expense', hindi: 'बिज़नेस खर्च जोड़ें' },
        { key: 'AD_EXP_RULES', label: 'Expense Categories, Limits & Hierarchy', hindi: 'खर्च श्रेणियाँ, सीमा व नियम' },
      ],
    },
    {
      key: 'AD_FINANCE',
      label: 'Finance, Credit & Collections',
      hindi: 'कलेक्शन, क्रेडिट व वित्त',
      module: 'FINANCE',
      submenus: [
        { key: 'AD_FIN_CONTROL', label: 'Payment & Collection Control Centre', hindi: 'पेमेंट व कलेक्शन कंट्रोल सेंटर' },
        { key: 'AD_FIN_LEDGER', label: 'Shopkeeper Ledger & Credit Agreements', hindi: 'लेज़र, क्रेडिट व अनुबंध' },
        { key: 'AD_FIN_HANDOVER', label: 'Employee Collections, Day Book & Office Closing', hindi: 'दैनिक क्लोज़िंग व डे बुक' },
      ],
    },
    {
      key: 'AD_SHOPKEEPERS',
      label: 'Shopkeepers & Catalogue',
      hindi: 'दुकानदार, स्टॉक व उत्पाद',
      module: 'SHOPKEEPERS',
      submenus: [
        { key: 'AD_SHOP_ALL', label: 'Shopkeepers, Approvals & Restrictions', hindi: 'दुकानदार व क्रेडिट नियंत्रण' },
        { key: 'AD_PROD_ALL', label: 'Products, Stock Inward & Weighted Cost', hindi: 'उत्पाद, स्टॉक आवक व मूल्यांकन' },
      ],
    },
    {
      key: 'AD_REPORTS',
      label: 'Master Reports & Analytics',
      hindi: 'मास्टर रिपोर्ट्स, लाभ-हानि व इतिहास',
      module: 'REPORTS',
      submenus: [
        { key: 'AD_REP_PROFIT_LOSS', label: 'Profit & Loss Report (COGS & Net Profit)', hindi: 'लाभ व हानि रिपोर्ट (P&L)' },
        { key: 'AD_REP_HISTORY', label: 'Permanent Report History (PDF / Print)', hindi: 'स्थायी रिपोर्ट इतिहास' },
        { key: 'AD_REP_EXPENSE', label: '20 Operational & Expense Reports', hindi: '20 ऑपरेशनल व खर्च रिपोर्ट' },
        { key: 'AD_REP_BUSINESS', label: 'Sales, Collection & Performance Reports', hindi: 'बिक्री, कलेक्शन व प्रदर्शन' },
      ],
    },
    {
      key: 'AD_TEAM_CHAT',
      label: 'Monika Team Chat',
      hindi: 'मोनिका टीम चैट',
      module: 'DASHBOARD',
      submenus: [
        { key: 'AD_CHAT_ALL', label: 'Groups, Moderation, Direct & Order Chats', hindi: 'स्टाफ ग्रुप, मॉडरेशन व ऑर्डर चैट' },
      ],
    },
    {
      key: 'AD_SETTINGS',
      label: 'Website, Policies & Live Monitoring',
      hindi: 'वेबसाइट, नीतियाँ व लाइव ऑडिट',
      module: 'SETTINGS',
      submenus: [
        { key: 'AD_SET_COMPANY', label: 'Contact Us, T&C & Policy Manager', hindi: 'संपर्क, नियम व नीतियाँ' },
        { key: 'AD_SET_EMP_TERMS', label: 'Employee Terms & Conditions', hindi: 'कर्मचारी नियम एवं शर्तें' },
        { key: 'AD_SET_SECURITY', label: 'Live Activity, Complete Audit & Backups', hindi: 'लाइव गतिविधि, ऑडिट व बैकअप' },
      ],
    },
  ],

  SUPER_ADMIN: [
    {
      key: 'SA_DASHBOARD',
      label: 'Executive Dashboard',
      hindi: 'सुपर एडमिन डैशबोर्ड',
      module: 'DASHBOARD',
      submenus: [
        { key: 'SA_DASH_OVERVIEW', label: 'Enterprise KPIs & Live Health', hindi: 'संपूर्ण व्यापार सारांश' },
      ],
    },
    {
      key: 'SA_ADMIN_GOV',
      label: 'Admin & System Governance',
      hindi: 'एडमिन व सिस्टम नियंत्रण',
      module: 'USERS',
      submenus: [
        { key: 'SA_GOV_ADMINS', label: 'Manage Admin Accounts & Activity', hindi: 'एडमिन खाते व निगरानी' },
        { key: 'SA_GOV_HIERARCHY', label: 'Expense Approval Hierarchy & Rules', hindi: 'खर्च अनुमोदन पदानुक्रम' },
        { key: 'SA_GOV_MENUS', label: 'Global Role & Employee Menu Permissions', hindi: 'वैश्विक मेनू व परमिशन' },
      ],
    },
    {
      key: 'SA_EXPENSES',
      label: 'Expense & Reimbursement Oversight',
      hindi: 'खर्च व एडमिन अनुमोदन',
      module: 'FINANCE',
      submenus: [
        { key: 'SA_EXP_ALL', label: 'Review Admin & All Expenses / Reimbursements', hindi: 'एडमिन व स्टाफ खर्च समीक्षा' },
      ],
    },
    {
      key: 'SA_OPERATIONS',
      label: 'Orders, Stock, Finance & HR',
      hindi: 'ऑपरेशन, वित्त व HR',
      module: 'ORDERS',
      submenus: [
        { key: 'SA_OPS_ORDERS', label: 'Orders, Shopkeepers & Employees', hindi: 'ऑर्डर, दुकानदार व स्टाफ' },
        { key: 'SA_OPS_FINANCE', label: 'Inventory, Suppliers, Finance & Payroll', hindi: 'इन्वेंट्री, खरीद, वित्त व वेतन' },
      ],
    },
    {
      key: 'SA_REPORTS',
      label: 'Reports & Export',
      hindi: 'रिपोर्ट्स व एक्सपोर्ट',
      module: 'REPORTS',
      submenus: [
        { key: 'SA_REP_ALL', label: 'All Enterprise Reports', hindi: 'सभी रिपोर्ट्स' },
      ],
    },
    {
      key: 'SA_TEAM_CHAT',
      label: 'Monika Team Chat',
      hindi: 'मोनिका टीम चैट',
      module: 'DASHBOARD',
      submenus: [
        { key: 'SA_CHAT_ALL', label: 'Groups, Moderation, Direct & Order Chats', hindi: 'स्टाफ ग्रुप, मॉडरेशन व ऑर्डर चैट' },
      ],
    },
    {
      key: 'SA_SYSTEM',
      label: 'Security, Audit & Backups',
      hindi: 'सुरक्षा, ऑडिट व बैकअप',
      module: 'SETTINGS',
      submenus: [
        { key: 'SA_SYS_SEC', label: 'Database Monitor, Backups & Settings', hindi: 'डेटाबेस, बैकअप व सेटिंग्स' },
      ],
    },
  ],

  RETAILER: [
    {
      key: 'RT_DASHBOARD',
      label: 'Dashboard',
      hindi: 'डैशबोर्ड',
      module: 'DASHBOARD',
      submenus: [
        { key: 'RT_DASH_HOME', label: 'Shop Summary & Scheme Highlights', hindi: 'दुकान सारांश व ऑफर' },
      ],
    },
    {
      key: 'RT_CATALOG',
      label: 'Product Catalogue & Orders',
      hindi: 'उत्पाद सूची व ऑर्डर',
      module: 'ORDERS',
      submenus: [
        { key: 'RT_CAT_BROWSE', label: 'Catalogue, Brands & Search Products', hindi: 'ब्रांड-वार उत्पाद खोजें' },
        { key: 'RT_CAT_CART', label: 'Cart & Create / Repeat Order', hindi: 'कार्ट व पिछला ऑर्डर दोहराएं' },
      ],
    },
    {
      key: 'RT_CATALOGUE',
      label: 'Catalogue',
      hindi: 'उत्पाद कैटलॉग',
      module: 'ORDERS',
      submenus: [
        { key: 'RT_CAT_PDF_VIEW', label: 'View & Download Product Catalogue', hindi: 'उत्पाद कैटलॉग देखें व डाउनलोड करें' },
      ],
    },
    {
      key: 'RT_ORDERS',
      label: 'My Orders & Delivery',
      hindi: 'मेरे ऑर्डर्स व डिलीवरी',
      module: 'ORDERS',
      submenus: [
        { key: 'RT_ORD_TRACK', label: 'Order Tracking & Delivery Date', hindi: 'ऑर्डर व डिलीवरी स्थिति' },
        { key: 'RT_ORD_INVOICES', label: 'Invoice Details & Download PDF', hindi: 'इनवॉइस व PDF डाउनलोड' },
      ],
    },
    {
      key: 'RT_PAYMENTS',
      label: 'MY PAYMENT CENTRE',
      hindi: 'मेरा भुगतान व रसीद केंद्र',
      module: 'FINANCE',
      submenus: [
        { key: 'RT_PAY_CENTRE_PAY', label: 'Pay Amount & Online Payment Gateway', hindi: 'राशि भुगतान व ऑनलाइन गेटवे' },
        { key: 'RT_PAY_LEDGER', label: 'Payment History & Download Receipts', hindi: 'सत्यापित भुगतान व PDF रसीदें' },
        { key: 'RT_PAY_SCHEMES', label: 'Schemes & Trade Offers', hindi: 'व्यापारिक स्कीम्स' },
      ],
    },
    {
      key: 'RT_RETAILER_UPDATES',
      label: 'Monika Industries – Retailer Updates',
      hindi: 'Monika Industries – दुकानदार सूचना चैनल',
      module: 'DASHBOARD',
      submenus: [
        { key: 'RT_UPD_FEED', label: 'Official Company Notices & Offers Feed', hindi: 'कंपनी के आधिकारिक नोटिस व ऑफर्स' },
      ],
    },
    {
      key: 'RT_SUPPORT',
      label: '48h Delivery Queries & Support',
      hindi: '48-घंटे डिलीवरी शिकायत व सहायता',
      module: 'COMPLAINTS',
      submenus: [
        { key: 'RT_SUP_COMPLAINTS', label: 'Delivery Queries, Complaints & Support', hindi: 'डिलीवरी शिकायत व सहायता' },
        { key: 'RT_SUP_CONTACT', label: 'Support, Terms & Contact Directory', hindi: 'कंपनी संपर्क, शर्तें व सहायता' },
      ],
    },
    {
      key: 'RT_ACCOUNT',
      label: 'My Profile & Password',
      hindi: 'मेरी प्रोफ़ाइल व पासवर्ड',
      module: 'DASHBOARD',
      submenus: [
        { key: 'RT_ACC_PROFILE', label: 'My Profile & Change Password', hindi: 'प्रोफ़ाइल व पासवर्ड बदलें' },
      ],
    },
  ],

  DESIGN_MANAGER: [
    {
      key: 'DM_DASHBOARD',
      label: 'Content Dashboard',
      hindi: 'कंटेंट डैशबोर्ड',
      module: 'DASHBOARD',
      submenus: [
        { key: 'DM_DASH_METRICS', label: 'Banners, Schemes & Approvals Overview', hindi: 'बैनर, स्कीम व अनुमोदन सारांश' },
      ],
    },
    {
      key: 'DM_WEBSITE',
      label: 'Website Design Studio',
      hindi: 'वेबसाइट डिज़ाइन स्टूडियो',
      module: 'CMS',
      submenus: [
        { key: 'DM_WEB_SECTIONS', label: 'Homepage, Banners, Categories, About & Footer', hindi: 'होमपेज, बैनर, श्रेणियाँ व फुटर' },
        { key: 'DM_WEB_PATTERN', label: 'Product Display Pattern', hindi: 'उत्पाद प्रदर्शन पैटर्न' },
        { key: 'DM_WEB_CATALOGUES', label: 'Catalogue PDFs', hindi: 'कैटलॉग PDF प्रबंधन' },
        { key: 'DM_WEB_PREVIEW', label: 'Live Mobile & Desktop Preview', hindi: 'लाइव मोबाइल व डेस्कटॉप प्रीव्यू' },
      ],
    },
    {
      key: 'DM_SHOPS',
      label: 'Shopkeeper Profile Manager',
      hindi: 'दुकानदार प्रोफ़ाइल प्रबंधन',
      module: 'SHOPKEEPERS',
      submenus: [
        { key: 'DM_SHOP_EDIT', label: 'Shop Info, Photo & Update Requests', hindi: 'दुकान विवरण व सुधार अनुरोध' },
      ],
    },
    {
      key: 'DM_SCHEMES',
      label: 'Scheme Template Designer',
      hindi: 'स्कीम टेम्पलेट डिज़ाइनर',
      module: 'SCHEMES',
      submenus: [
        { key: 'DM_SCH_TEMPLATES', label: '10 Creative Templates & Targeting', hindi: '10 स्कीम टेम्पलेट व प्रकाशन' },
      ],
    },
    {
      key: 'DM_PROMOS',
      label: 'Promo & Notice Studio',
      hindi: 'प्रमोशनल सूचना स्टूडियो',
      module: 'CMS',
      submenus: [
        { key: 'DM_PROMO_CREATE', label: 'Popups, Banners & Scheduled Notices', hindi: 'पॉपअप, बैनर व शेड्यूल सूचना' },
      ],
    },
    {
      key: 'DM_TEAM_CHAT',
      label: 'Monika Team Chat',
      hindi: 'मोनिका टीम चैट',
      module: 'DASHBOARD',
      submenus: [
        { key: 'DM_CHAT_ALL', label: 'Staff Groups, Direct & Order Chats', hindi: 'स्टाफ ग्रुप, 1:1 व ऑर्डर चैट' },
      ],
    },
    {
      key: 'DM_ANALYTICS',
      label: 'Content Analytics',
      hindi: 'कंटेंट एनालिटिक्स',
      module: 'REPORTS',
      submenus: [
        { key: 'DM_ANA_VIEWS', label: 'Seen, Read & Banner Engagement', hindi: 'देखे गए स्कीम व क्लिक आँकड़े' },
      ],
    },
  ],
};

export const CORE_MENU_ACTIONS: { key: PermissionAction; label: string; hindi: string }[] = [
  { key: 'VIEW', label: 'View', hindi: 'देखें' },
  { key: 'ADD', label: 'Add', hindi: 'जोड़ें' },
  { key: 'EDIT', label: 'Edit', hindi: 'संपादित करें' },
  { key: 'DELETE', label: 'Delete', hindi: 'हटाएं' },
  { key: 'APPROVE', label: 'Approve', hindi: 'स्वीकृत करें' },
  { key: 'REJECT', label: 'Reject', hindi: 'अस्वीकृत करें' },
  { key: 'ASSIGN', label: 'Assign', hindi: 'असाइन करें' },
  { key: 'VERIFY', label: 'Verify', hindi: 'सत्यापित करें' },
  { key: 'PUBLISH', label: 'Publish', hindi: 'प्रकाशित करें' },
  { key: 'EXPORT', label: 'Export', hindi: 'एक्सपोर्ट' },
  { key: 'PRINT', label: 'Print', hindi: 'प्रिंट' },
];

export const MENU_APPLICABLE_ACTIONS: Record<string, PermissionAction[]> = {
  // Salesman
  SM_DASHBOARD: ['VIEW'],
  SM_AREAS: ['VIEW'],
  SM_SHOPS: ['VIEW', 'ADD', 'EDIT'],
  SM_ALL_SHOPS: ['VIEW', 'ADD'],
  SM_ORDERS: ['VIEW', 'ADD', 'EDIT', 'PRINT'],
  SM_CATALOGUE: ['VIEW', 'DOWNLOAD'],
  SM_VISITS: ['VIEW', 'ADD', 'EDIT'],
  SM_COLLECT_PAYMENT: ['VIEW', 'ADD', 'PRINT'],
  SM_DAILY_CLOSING: ['VIEW', 'ADD', 'SUBMIT', 'PRINT'],
  SM_COLLECTION: ['VIEW', 'ADD', 'PRINT'],
  SM_EXPENSES: ['VIEW', 'ADD', 'EDIT'],
  SM_FOLLOWUPS: ['VIEW', 'ADD', 'EDIT'],
  SM_REPORTS: ['VIEW', 'EXPORT', 'PRINT'],
  SM_TEAM_CHAT: ['VIEW', 'ADD'],
  SM_ACCOUNT: ['VIEW'],

  // Delivery Boy
  DB_DASHBOARD: ['VIEW'],
  DB_DELIVERIES: ['VIEW', 'PRINT'],
  DB_ACTIONS: ['VIEW', 'EDIT', 'VERIFY'],
  DB_COLLECTION: ['VIEW', 'ADD', 'PRINT'],
  DB_EXPENSES: ['VIEW', 'ADD', 'EDIT'],
  DB_HANDOVER: ['VIEW', 'ADD', 'PRINT'],
  DB_CLOSING: ['VIEW', 'ADD', 'PRINT'],
  DB_REPORTS: ['VIEW', 'EXPORT', 'PRINT'],
  DB_TEAM_CHAT: ['VIEW', 'ADD'],
  DB_ACCOUNT: ['VIEW'],

  // Packer
  PK_DASHBOARD: ['VIEW'],
  PK_PACKING: ['VIEW', 'EDIT', 'PRINT'],
  PK_EXCEPTIONS: ['VIEW', 'ADD', 'EDIT'],
  PK_SUMMARY: ['VIEW', 'EXPORT', 'PRINT'],
  PK_WORK: ['VIEW'],
  PK_EXPENSES: ['VIEW', 'ADD', 'EDIT'],
  PK_TEAM_CHAT: ['VIEW', 'ADD'],
  PK_ACCOUNT: ['VIEW'],

  // Biller
  BL_DASHBOARD: ['VIEW', 'EXPORT'],
  BL_ORDERS: ['VIEW', 'ADD', 'EDIT', 'APPROVE', 'REJECT', 'PRINT'],
  BL_SALESMAN_ORDERS: ['VIEW', 'APPROVE', 'REJECT', 'EXPORT'],
  BL_BILLING: ['VIEW', 'ADD', 'EDIT', 'VERIFY', 'EXPORT', 'PRINT'],
  BL_PACKING: ['VIEW', 'APPROVE', 'REJECT', 'ASSIGN', 'VERIFY', 'PRINT'],
  BL_DELIVERY: ['VIEW', 'ASSIGN', 'VERIFY', 'EXPORT', 'PRINT'],
  BL_TERRITORY: ['VIEW', 'ADD', 'EDIT', 'ASSIGN'],
  BL_COLLECTION: ['VIEW', 'EDIT', 'VERIFY', 'EXPORT', 'PRINT'],
  BL_DAILY_CLOSING: ['VIEW', 'VERIFY', 'EXPORT', 'PRINT'],
  BL_PAYMENT_CONTROL: ['VIEW', 'VERIFY', 'EXPORT', 'PRINT'],
  BL_EXPENSES: ['VIEW', 'ADD', 'EDIT'],
  BL_EXPENSE_APPROVALS: ['VIEW', 'APPROVE', 'REJECT', 'VERIFY', 'EXPORT'],
  BL_LIVE_TRACKING: ['VIEW', 'EXPORT', 'PRINT'],
  BL_KYC_VERIFICATION: ['VIEW', 'APPROVE', 'REJECT', 'VERIFY', 'EXPORT'],
  BL_EMP_KYC: ['VIEW', 'APPROVE', 'REJECT', 'VERIFY'],
  BL_SHOPKEEPERS: ['VIEW', 'ADD', 'EDIT', 'APPROVE', 'REJECT', 'VERIFY'],
  BL_STOCK_INWARD: ['VIEW', 'ADD', 'EDIT', 'SUBMIT', 'PRINT'],
  BL_DAY_BOOK: ['VIEW', 'ADD', 'EXPORT', 'PRINT'],
  BL_CASH_HANDOVER: ['VIEW', 'VERIFY', 'PRINT'],
  BL_OFFICE_CLOSING: ['VIEW', 'ADD', 'SUBMIT', 'EXPORT', 'PRINT'],
  BL_PROFIT_LOSS: ['VIEW', 'EXPORT', 'PRINT'],
  BL_PRODUCTS: ['VIEW', 'EDIT', 'EXPORT'],
  BL_REPORTS: ['VIEW', 'EXPORT', 'PRINT'],
  BL_REPORT_HISTORY: ['VIEW', 'EXPORT', 'PRINT'],
  BL_SUPPORT: ['VIEW', 'ADD', 'EDIT', 'ASSIGN'],
  BL_TEAM_CHAT: ['VIEW', 'ADD'],
  BL_ACCOUNT: ['VIEW'],

  // Admin
  AD_DASHBOARD: ['VIEW', 'EXPORT', 'PRINT'],
  AD_ORDERS: ['VIEW', 'ADD', 'EDIT', 'APPROVE', 'REJECT', 'ASSIGN', 'VERIFY', 'EXPORT', 'PRINT'],
  AD_EMPLOYEES: ['VIEW', 'ADD', 'EDIT', 'APPROVE', 'ASSIGN', 'EXPORT'],
  AD_PERMISSIONS: ['VIEW', 'EDIT', 'APPROVE'],
  AD_EXPENSES: ['VIEW', 'ADD', 'APPROVE', 'REJECT', 'VERIFY', 'EXPORT'],
  AD_FINANCE: ['VIEW', 'ADD', 'EDIT', 'APPROVE', 'REJECT', 'VERIFY', 'EXPORT', 'PRINT'],
  AD_SHOPKEEPERS: ['VIEW', 'ADD', 'EDIT', 'APPROVE', 'REJECT', 'VERIFY', 'EXPORT'],
  AD_REPORTS: ['VIEW', 'EXPORT', 'PRINT'],
  AD_TEAM_CHAT: ['VIEW', 'ADD', 'EDIT', 'DELETE'],
  AD_SETTINGS: ['VIEW', 'EDIT', 'APPROVE'],

  // Super Admin
  SA_DASHBOARD: ['VIEW', 'EXPORT', 'PRINT'],
  SA_ADMIN_GOV: ['VIEW', 'ADD', 'EDIT', 'APPROVE', 'REJECT', 'ASSIGN'],
  SA_EXPENSES: ['VIEW', 'ADD', 'APPROVE', 'REJECT', 'VERIFY', 'EXPORT'],
  SA_OPERATIONS: ['VIEW', 'ADD', 'EDIT', 'APPROVE', 'REJECT', 'ASSIGN', 'VERIFY', 'EXPORT', 'PRINT'],
  SA_REPORTS: ['VIEW', 'EXPORT', 'PRINT'],
  SA_TEAM_CHAT: ['VIEW', 'ADD', 'EDIT', 'DELETE'],
  SA_SYSTEM: ['VIEW', 'EDIT', 'APPROVE', 'VERIFY'],

  // Shopkeeper
  RT_DASHBOARD: ['VIEW'],
  RT_CATALOG: ['VIEW', 'ADD'],
  RT_CATALOGUE: ['VIEW', 'DOWNLOAD'],
  RT_ORDERS: ['VIEW', 'PRINT'],
  RT_PAYMENTS: ['VIEW', 'PRINT'],
  RT_RETAILER_UPDATES: ['VIEW'],
  RT_SUPPORT: ['VIEW', 'ADD'],
  RT_ACCOUNT: ['VIEW', 'EDIT'],

  // Design Manager
  DM_DASHBOARD: ['VIEW'],
  DM_WEBSITE: ['VIEW', 'ADD', 'EDIT', 'PUBLISH'],
  DM_SHOPS: ['VIEW', 'EDIT', 'SUBMIT'],
  DM_SCHEMES: ['VIEW', 'ADD', 'EDIT', 'DELETE', 'SUBMIT', 'PUBLISH'],
  DM_PROMOS: ['VIEW', 'ADD', 'EDIT', 'SUBMIT', 'PUBLISH'],
  DM_TEAM_CHAT: ['VIEW', 'ADD'],
  DM_ANALYTICS: ['VIEW', 'EXPORT'],
};

export function getApplicableActionsForMenu(menuKey: string, menuDef?: MainMenuDef): PermissionAction[] {
  if (menuDef?.allowedActions && menuDef.allowedActions.length > 0) return menuDef.allowedActions;
  return MENU_APPLICABLE_ACTIONS[menuKey] || ['VIEW', 'ADD', 'EDIT'];
}

export const ALL_GRANULAR_ACTIONS: { key: PermissionAction; label: string; hindi: string }[] = [
  { key: 'VIEW', label: 'View', hindi: 'देखें' },
  { key: 'ADD', label: 'Add', hindi: 'जोड़ें' },
  { key: 'EDIT', label: 'Edit', hindi: 'संपादित करें' },
  { key: 'DELETE', label: 'Delete', hindi: 'हटाएं' },
  { key: 'SUBMIT', label: 'Submit', hindi: 'सबमिट करें' },
  { key: 'APPROVE', label: 'Approve', hindi: 'स्वीकृत करें' },
  { key: 'REJECT', label: 'Reject', hindi: 'अस्वीकृत करें' },
  { key: 'VERIFY', label: 'Verify', hindi: 'सत्यापित करें' },
  { key: 'ASSIGN', label: 'Assign', hindi: 'असाइन करें' },
  { key: 'REASSIGN', label: 'Reassign', hindi: 'रीअसाइन करें' },
  { key: 'EXPORT', label: 'Export', hindi: 'एक्सपोर्ट' },
  { key: 'PRINT', label: 'Print', hindi: 'प्रिंट' },
  { key: 'DOWNLOAD', label: 'Download', hindi: 'डाउनलोड' },
  { key: 'VIEW_REPORTS', label: 'View Reports', hindi: 'रिपोर्ट्स देखें' },
];
