import { jsPDF } from 'jspdf';

interface SectionItem {
  title: string;
  points: string[];
}

interface FeatureSection {
  category: string;
  badge: string;
  description: string;
  items: SectionItem[];
}

export const generateFeaturesPdf = (): void => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let currentY = margin;

  const sections: FeatureSection[] = [
    {
      category: '1. ARCHITECTURE & CORE BUSINESS BOUNDARIES',
      badge: 'SYSTEM OVERVIEW',
      description:
        'Full-stack B2B distribution website and internal ERP designed for Monika Industries across mobile phones (320px+), tablets, laptops, and desktops.',
      items: [
        {
          title: 'Technology Stack & Progressive Web App (PWA)',
          points: [
            'Frontend: React 19, TypeScript, Vite, Tailwind CSS with responsive breakpoints from 320px to 1440px+ and role-specific sidebar/mobile navigation.',
            'Backend & Persistence: Node.js + Express server (server.ts) with SQLite persistence (server/db.ts), role-based API bootstrap filtering, and session tokens.',
            'PWA Support: Installable on Android, iOS, and Desktop browsers with offline caching and fast standalone launch.',
            'Bilingual UI: Instant English & Hindi interface toggle across public storefront and internal staff workspaces.',
          ],
        },
        {
          title: 'Official Accounting Boundary (BUSY Enterprises 21)',
          points: [
            'BUSY Enterprises 21 remains the official GST billing, accounting, and tax ledger software.',
            'The ERP focuses strictly on Order Booking, Warehouse Packing, Official BUSY Invoice Reference & PDF Upload, Delivery Tracking, and Collection Reconciliation.',
            'Verified shopkeeper outstandings, payment allocations, and vouchers link back to official BUSY records.',
          ],
        },
        {
          title: 'Strict Financial Privacy & Role Isolation Rules',
          points: [
            'Shopkeeper Privacy: Internal Credit Limit, Available Credit, Credit Utilization, and internal credit eligibility are strictly hidden from Shopkeepers across dashboard, profile, order cart, payments, and notifications.',
            'Design Manager Isolation: Website Design Manager cannot view or edit credit limits, customer ledgers, ERP order values, purchase rates, billing prices, or BUSY invoices.',
            'No AI OCR on Handwritten Orders: Salesman photo order uploads are preserved in original high resolution without AI handwriting recognition or automated SKU extraction.',
          ],
        },
      ],
    },
    {
      category: '2. PUBLIC WEBSITE & GUEST STOREFRONT (PRE-LOGIN)',
      badge: 'VISITOR & CMS DRIVEN',
      description:
        'Live public-facing distribution portal managed via the CMS & Website Design Manager (published changes appear only after Admin/Biller approval or publish permission).',
      items: [
        {
          title: 'Dynamic Homepage Layout, Banners & Brand Showcase',
          points: [
            'Customizable storefront themes, primary/accent colors, logo, hero headline/subheading, top announcement ticker, and footer details.',
            'Published Hero & Section Website Banners created in Website Studio go live automatically upon approval.',
            'Company-wise product showcase displaying product photos, case packs, category filters, and MRP while masking internal distributor wholesale rates until login.',
          ],
        },
        {
          title: 'Published Trade Schemes Showcase',
          points: [
            'Displays Admin/Biller-published creative Scheme Templates in dedicated website cards with validity dates and creative offer descriptions.',
            'Supports festival, quantity, carton, category, and brand promotions styled visually without exposing billing internals.',
          ],
        },
        {
          title: 'New Shopkeeper Self-Registration & Multi-Mode Login',
          points: [
            'Kirana stores and wholesalers can self-register online with shop name, owner name, phone, village/beat, and KYC details for Admin/Biller approval.',
            'Supports login via Username, Employee ID, Email, or 10-digit Phone Number + Password (plus OTP/reset controls managed by Admin).',
            'Includes 5 published policy pages (Privacy Policy, Terms & Conditions, Return Policy, Delivery Policy, Credit Disclaimer) and company helpline contacts.',
          ],
        },
      ],
    },
    {
      category: '3. ALL 8 USER ROLES & DEDICATED WORKSPACES',
      badge: 'ROLE-BASED ACCESS (RBAC)',
      description:
        'Every user role logs into a tailored responsive desk restricted to its authorized menus, data scope, and actions.',
      items: [
        {
          title: 'Role 1: Shopkeeper / Retailer (RETAILER)',
          points: [
            'Self Order Booking: Browse authorized catalog by brand/category, select cartons or loose pieces, and submit orders with applicable payment instructions (Cash / Credit instructions) — without seeing internal credit limits.',
            'Live Scheme Popups & Cards: Views published schemes targeted to their shop/beat/city with configurable popup frequency (Every Login, Once Per Day, First Time Only, Banner Only) and analytics tracking.',
            'Order Tracking & BUSY Invoices: Track order progress (Pending -> Packing -> Billed -> Out for Delivery -> Delivered) and download official BUSY invoice PDFs.',
            'Verified Payments & Support: View verified payment history, applicable due instructions, raise support complaints, and submit shop KYC/profile change requests.',
          ],
        },
        {
          title: 'Role 2: Salesman (SALESMAN)',
          points: [
            'Beat & Village Coverage: Manage assigned routes/beats, log shop visits, check-ins, and schedule callback follow-ups.',
            'Dual Order Booking: Create (a) Manual itemized SKU orders OR (b) Handwritten Photo Orders using mobile camera or gallery with multi-page capture, crop, rotate, zoom preview, and remarks (zero AI processing).',
            'Field Collection & Daily Closing: Record Cash, UPI, Bank Transfer, or Cheque collections against shops, generate digital receipts, submit daily closing summaries, and claim travel/field expenses.',
          ],
        },
        {
          title: 'Role 3: Warehouse Packer (PACKER)',
          points: [
            'Packing Queue: Separate queue for Manual Orders and Handwritten Photo Orders with zoomable, downloadable, printable multi-page photo viewer.',
            'Nag & Box Accounting: Enter exact Carton, Theli, Katta, and Other package counts along with unpacked/shortage notes.',
            'Exception Reporting: Raise Shortage, Extra, Wrong Item, Replacement, or Damage reports with evidence photos, plus track personal work metrics and attendance.',
          ],
        },
        {
          title: 'Role 4: Biller (BILLER)',
          points: [
            'Unified Order Monitoring: View Shopkeeper Self Orders, Salesman Manual Orders, Salesman Photo Orders, and create Direct Counter/Phone Orders.',
            'Packing Coordination & Self-Packing: Assign warehouse packers, verify packed Nags, or perform Biller Direct Self-Packing when permitted.',
            'BUSY Invoice Upload & Dispatch Assignment: Link BUSY Enterprises 21 invoice numbers, upload official PDF invoices + supporting docs, and single/bulk assign orders to Delivery Boys.',
            'Collection, Handover & Scheme Approvals: Verify salesman/delivery collections, reconcile cash handovers (flagging discrepancies), approve Daily Closings, review lower-staff expenses, and Approve/Publish Design Manager Scheme Templates & Banners.',
          ],
        },
        {
          title: 'Role 5: Delivery Boy (DELIVERY_BOY)',
          points: [
            'Dispatch & Route Queue: View assigned bills/orders grouped by route and village with shop contact details.',
            'OTP & Proof of Delivery (POD): Update status (Out for Delivery, Reached, OTP Verification, POD Photo Capture) plus handle Failed/Partial/Shop-Closed exceptions.',
            'Cash/UPI Collection & Cash Handover: Record on-delivery payments, log fuel/route expenses, submit Cash Handover to Biller, and complete End-of-Day Closing.',
          ],
        },
        {
          title: 'Role 6: Website Design Manager (DESIGN_MANAGER)',
          points: [
            'Website Builder & Live Preview: Edit storefront template, primary/accent colors, logo, hero headlines, announcements, and banners with interactive Desktop & Mobile live preview.',
            '10-Template Scheme Designer: Create creative scheme cards (Product Offer, Company Scheme, Festival Offer, Flash Deal, Combo, Target Gift, Loyalty, Clearance, B2B Special, Notice Alert) with promotional offer text, targeting (All / City / Village / Category / Specific Shops), and popup frequency.',
            'Non-Financial Shopkeeper Profile Edits: Propose non-financial updates (shop name, owner name, address, village, photo, contact) with field-level diff queued for Admin approval.',
            'Promotional Notices & Engagement Analytics: Compose scheduled promo notices and track Scheme & Banner Seen, Read, Click counts and CTR% across 12 Admin-controlled permissions.',
          ],
        },
        {
          title: 'Role 7: Admin (ADMIN - 14-Section Control Centre)',
          points: [
            '14 Organized Sections: (1) Employees & Roles, (2) Menu & Granular Permissions + Design Manager 12-Right Matrix, (3) Order & Workflow Settings, (4) Billing & Packing, (5) Delivery Settings, (6) Village & Route Beats, (7) Collection & Closing, (8) Expenses & Approvals, (9) Shopkeepers & Internal Credit Controls, (10) Website CMS & 5 Policies, (11) Notifications & Rights, (12) Master Reports (CSV/PDF), (13) Security, Sessions & SQLite Backups, (14) Immutable Audit Log.',
            'Approval Queues: Approve KYC registrations, shopkeeper profile diffs (from both Shopkeepers & Design Manager), credit overrides, order edits, scheme templates, banners, promotional notices, expenses, and closings.',
            '1-Click Role Desk Switcher: Instantly preview/operate Salesman, Biller, Packer, Delivery Boy, or Design Manager desks from the Admin Control Centre.',
          ],
        },
        {
          title: 'Role 8: Super Admin (SUPER_ADMIN)',
          points: [
            'Enterprise Command: Multi-admin governance (create/deactivate Admin accounts), global menu/expense hierarchy controls, Executive BI P&L / Net Profit charts, and SQLite database integrity monitoring.',
          ],
        },
      ],
    },
    {
      category: '4. END-TO-END WORKFLOWS & APPROVAL PIPELINES',
      badge: 'OPERATIONS FLOW',
      description:
        'Summary of core end-to-end operational and publishing loops for explaining system behavior clearly.',
      items: [
        {
          title: 'Primary Order-to-Delivery-to-Cash Flow',
          points: [
            'Step 1: Order created by Shopkeeper Self, Salesman (Manual SKU or Multi-Page Photo Order), or Biller Direct.',
            'Step 2: Optional Admin approval if credit/overdue rules require; otherwise routed directly to Packing queue.',
            'Step 3: Packer inspects SKU list or handwritten photo pages, packs goods, and logs Carton/Theli/Katta Nag counts (or Biller self-packs).',
            'Step 4: Biller enters official bill in BUSY Enterprises 21, uploads Invoice Reference & PDF to ERP, and assigns a Delivery Boy.',
            'Step 5: Delivery Boy completes trip via OTP + POD photo and logs payment; Biller verifies collection, cash handover, and daily closing.',
          ],
        },
        {
          title: 'Website & Design Studio Approval Flow',
          points: [
            'Design Manager creates/edits website layout, banners, scheme templates, promotional notices, or non-financial shopkeeper info requests.',
            'If Publish Content permission is off, submissions enter PENDING_APPROVAL queues.',
            'Admin or Biller reviews Scheme Templates & Banners (Approve / Publish Live / Unpublish / Reject). Admin reviews Shopkeeper Profile Diffs (oldValues vs proposedValues) and Promotional Notices.',
            'Published banners & schemes render immediately on the public landing page and Shopkeeper portal popups.',
          ],
        },
        {
          title: 'Security, Lockout & Audit Accountability',
          points: [
            'Brute-force login protection locks repeated failed attempts and alerts Admins.',
            'Employee deactivation never deletes historical orders, collections, expenses, or audit records.',
            'Every critical action (role change, permission edit, credit override, invoice link, approval, and publish) appends an immutable audit log entry with actor, timestamp, and before/after values.',
          ],
        },
      ],
    },
  ];

  const checkPageBreak = (neededHeight: number) => {
    if (currentY + neededHeight > pageHeight - margin - 10) {
      doc.addPage();
      currentY = margin;
      drawPageHeader();
    }
  };

  const drawPageHeader = () => {
    doc.setFillColor(15, 23, 42);
    doc.rect(margin, currentY, contentWidth, 12, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('MONIKA INDUSTRIES  |  COMPLETE WEBSITE & ERP SPECIFICATION', margin + 4, currentY + 7.5);

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text('SYSTEM GUIDE & OVERVIEW', pageWidth - margin - 4, currentY + 7.5, { align: 'right' });

    currentY += 16;
  };

  doc.setFillColor(15, 23, 42);
  doc.rect(margin, currentY, contentWidth, 34, 'F');

  doc.setFillColor(245, 158, 11);
  doc.rect(margin, currentY, contentWidth, 2.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  doc.text('MONIKA INDUSTRIES - WEBSITE & DISTRIBUTION ERP', margin + 6, currentY + 11.5);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text('Complete Functional, Role-Based Access, Workflow & Architecture Specification PDF', margin + 6, currentY + 18.5);

  doc.setFontSize(8);
  doc.setTextColor(245, 158, 11);
  doc.text(
    '8 User Roles  |  Public Storefront CMS  |  Design Manager Studio  |  Photo Orders  |  BUSY 21 Integration',
    margin + 6,
    currentY + 26
  );

  currentY += 38;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.rect(margin, currentY, contentWidth, 15, 'FD');

  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.text('Stack: React 19 + TypeScript + Vite + Express + SQLite + PWA', margin + 4, currentY + 5.8);
  doc.text('Core Rule: Accounting & GST stay in BUSY Enterprises 21; Credit Limits hidden from Shopkeepers', margin + 4, currentY + 11);

  const todayStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  doc.text(`Generated: ${todayStr}`, pageWidth - margin - 4, currentY + 5.8, { align: 'right' });

  currentY += 19;

  sections.forEach((section, sIndex) => {
    checkPageBreak(25);

    const headerColor: [number, number, number] =
      sIndex === 0
        ? [15, 23, 42]
        : sIndex === 1
        ? [37, 99, 235]
        : sIndex === 2
        ? [5, 150, 105]
        : [180, 83, 9];
    doc.setFillColor(headerColor[0], headerColor[1], headerColor[2]);
    doc.rect(margin, currentY, contentWidth, 9, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(section.category.toUpperCase(), margin + 4, currentY + 6);

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`[${section.badge}]`, pageWidth - margin - 4, currentY + 6, { align: 'right' });

    currentY += 12;

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    const descLines = doc.splitTextToSize(section.description, contentWidth);
    doc.text(descLines, margin, currentY);
    currentY += descLines.length * 4.4 + 2;

    section.items.forEach((item, itemIdx) => {
      checkPageBreak(22);

      doc.setFillColor(241, 245, 249);
      doc.rect(margin, currentY, contentWidth, 6.2, 'F');
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text(`${itemIdx + 1}. ${item.title}`, margin + 3, currentY + 4.4);
      currentY += 8.2;

      item.points.forEach((point) => {
        checkPageBreak(12);

        doc.setFillColor(245, 158, 11);
        doc.circle(margin + 2.5, currentY + 1.8, 0.8, 'F');

        doc.setTextColor(51, 65, 85);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);

        const pointLines = doc.splitTextToSize(point, contentWidth - 7);
        doc.text(pointLines, margin + 6, currentY + 2.5);
        currentY += pointLines.length * 4 + 1.4;
      });

      currentY += 2;
    });

    currentY += 5;
  });

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - margin + 2, pageWidth - margin, pageHeight - margin + 2);

    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.setFont('helvetica', 'normal');
    doc.text(
      'Monika Industries - Complete Website & Distribution ERP Overview PDF',
      margin,
      pageHeight - margin + 6
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - margin + 6, {
      align: 'right',
    });
  }

  doc.save('Monika_Industries_Website_And_ERP_Overview.pdf');
};
