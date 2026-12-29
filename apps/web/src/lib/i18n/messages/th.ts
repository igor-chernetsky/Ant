import type { Messages } from './en';
import { thExtended } from './th-extended';

const { homePage, common: commonExtended, ...extendedNamespaces } = thExtended;

export const th: Messages = {
  common: {
    cancel: 'ยกเลิก',
    confirm: 'ยืนยัน',
    pleaseWait: 'กรุณารอสักครู่…',
    close: 'ปิด',
    loading: 'กำลังโหลด…',
    email: 'อีเมล',
    password: 'รหัสผ่าน',
    home: 'หน้าแรก',
    optional: 'ไม่บังคับ',
    saved: 'บันทึกแล้ว',
    dash: '—',
    ...commonExtended,
  },
  header: {
    admin: 'ผู้ดูแล',
    contractors: 'ผู้รับเหมา',
    supplyRegistry: 'ทะเบียน',
    messages: "ข้อความ",
    signatureRequests: 'คำขอลงนาม',
    settings: 'การตั้งค่า',
    ads: 'โฆษณา',
    projectsTable: 'ตารางโครงการ',
    clients: 'ลูกค้า',
    contractor: 'ผู้รับเหมา',
    designer: 'ผู้ออกแบบ',
    account: 'บัญชี',
    materials: 'วัสดุ',
    projects: 'โครงการ',
    help: 'ช่วยเหลือ',
    contactUs: 'ติดต่อเรา',
    contactDialogLead:
      'ติดต่อทีมงานทางอีเมล หรือส่งข้อความผ่านแบบฟอร์มด้านล่าง',
    contactSendEmail: 'ส่งอีเมล',
    contactMessageOn: 'ส่งข้อความถึงเราทาง {channel}',
    contactOrSendForm: 'หรือส่งข้อความถึงเรา',
    contactFormContact: 'อีเมลหรือเบอร์โทร',
    contactFormContactPlaceholder: 'you@example.com หรือ +66 ...',
    contactFormMessage: 'ข้อความ',
    contactFormMessagePlaceholder: 'เราช่วยอะไรคุณได้บ้าง?',
    contactFormSubmit: 'ส่งข้อความ',
    contactFormSent: 'ส่งข้อความแล้ว เราจะติดต่อกลับโดยเร็ว',
    contactFormSentButton: 'ส่งข้อความแล้ว',
    contactFormSendFailed: 'ส่งข้อความไม่สำเร็จ',
    primaryNav: 'เมนูหลัก',
    menu: 'เมนู',
    openMenu: 'เปิดเมนู',
    closeMenu: 'ปิดเมนู',
    createProject: 'สร้างโครงการ',
    signIn: 'เข้าสู่ระบบ',
    signOut: 'ออกจากระบบ',
    signedIn: 'เข้าสู่ระบบแล้ว',
    language: 'ภาษา',
    lang_en: 'English',
    lang_th: 'ไทย',
    lang_ru: 'Русский',
  },
  notifications: {
    title: 'การแจ้งเตือน',
    ariaLabel: 'การแจ้งเตือน',
    empty: 'ยังไม่มีการแจ้งเตือน',
    markAllRead: 'อ่านทั้งหมด',
    open: 'เปิด',
    kinds: {
      clientBidSubmittedTitle: 'ได้รับข้อเสนอเชิงพาณิชย์',
      clientBidSubmittedBody:
        '{company} ส่งข้อเสนอสำหรับ {project} ({amount} THB)',
      clientBidEnrolledTitle: 'ใบสมัครเข้าร่วมใหม่',
      clientBidEnrolledBody:
        '{company} สมัครเป็นผู้เข้าแข่ง #{n} ใน {project}',
      clientClarificationQuestionsTitle: 'ได้รับคำถามชี้แจง',
      clientClarificationQuestionsBody:
        '{company} ส่งคำถามชี้แจง ({count}) สำหรับ {project}',
      clientBidMessageTitle: 'ข้อความใหม่ในโครงการของคุณ',
      clientBidMessageBody: '{project}: {preview}',
      clientTenderDeadlineTitle: 'ครบกำหนดรับใบสมัคร',
      clientTenderDeadlineBody:
        'ครบกำหนดรับใบสมัครสำหรับ {project} แล้ว',
      clientDeclinedProposalTitle: 'ผู้รับเหมาปฏิเสธการเสนอ',
      clientDeclinedProposalBody:
        '{company} ปฏิเสธการส่งข้อเสนอสำหรับ {project}',
      contractorCounterOfferTitle: 'ได้รับข้อเสนอตอบกลับ',
      contractorBidSelectedTitle: 'คุณถูกเลือก',
      contractTermsUpdatedTitle: 'อัปเดตเงื่อนไขสัญญาแล้ว',
      contractTermsUpdatedBody:
        'เงื่อนไขสัญญาของ {project} ถูกอัปเดตแล้ว ตรวจสอบและลงนามอีกครั้งหากจำเป็น',
      contractCustomFileUpdatedBody:
        'มีการอัปโหลดไฟล์สัญญาสำหรับ {project} ลายเซ็นก่อนหน้าถูกล้างแล้ว',
      contractPartySignedTitle: 'มีการลงนามในสัญญา',
      contractFullySignedTitle: 'ลงนามสัญญาครบแล้ว',
      contractAddendumCreatedTitle: 'สร้างข้อตกลงเพิ่มเติมแล้ว',
      contractAddendumCreatedBody:
        'สร้าง “{addendum}” ใน {project} แล้ว ผู้รับเหมาต้องลงนามก่อน',
      contractAddendumPartySignedTitle: 'มีการลงนามข้อตกลงเพิ่มเติม',
      contractAddendumPartySignedBody:
        'มีฝ่ายหนึ่งลงนาม “{addendum}” ใน {project}',
      contractAddendumFullySignedTitle: 'ลงนามข้อตกลงเพิ่มเติมครบแล้ว',
      contractAddendumFullySignedBody:
        '“{addendum}” ลงนามครบแล้วใน {project}',
      adminSignatureRequestCreatedTitle: 'คำขออนุญาตลงนาม',
      adminSignatureRequestCreatedBody:
        '{company} ขออนุญาตลงนามใน {project}',
      contractorSignatureRequestApprovedTitle: 'อนุญาตให้ลงนามแล้ว',
      contractorSignatureRequestApprovedBody:
        'คุณสามารถลงนามสัญญาใน {project} ได้แล้ว',
      contractorSignatureRequestRejectedTitle: 'คำขอลงนามถูกปฏิเสธ',
      contractorSignatureRequestRejectedBody:
        'คำขออนุญาตสำหรับ {project} ถูกปฏิเสธ',
      clientProgressClaimSubmittedTitle: 'ได้รับ progress claim',
      clientProgressClaimSubmittedBody:
        '{company} ส่ง claim #{n} สำหรับ {project} ({amount} THB)',
      contractorProgressClaimApprovedTitle: 'อนุมัติ progress claim แล้ว',
      contractorProgressClaimApprovedBody:
        'Claim #{n} ของ {project} ได้รับการอนุมัติ ({amount} THB)',
      contractorProgressClaimRejectedTitle: 'progress claim ถูกปฏิเสธ',
      contractorProgressClaimRejectedBody:
        'Claim #{n} ของ {project} ถูกปฏิเสธ',
      contractorAdvancePaymentSlipAttachedTitle: 'ส่งสลิปเงินล่วงหน้าแล้ว',
      contractorAdvancePaymentSlipAttachedBody:
        'ลูกค้าส่งสลิปเงินล่วงหน้า {count} ไฟล์ใน {project} ({amount} THB)',
      contractorProgressClaimPaymentSlipAttachedTitle: 'ส่งสลิปการชำระแล้ว',
      contractorProgressClaimPaymentSlipAttachedBody:
        'ลูกค้าส่งสลิป {count} ไฟล์สำหรับ claim #{n} ใน {project} ({amount} THB)',
      contractorDefectReportedTitle: 'มีการรายงานข้อบกพร่อง',
      contractorDefectReportedBody:
        'มีการรายงานข้อบกพร่อง #{n} ใน {project}',
      contractorDefectResubmittedTitle: 'ส่งข้อบกพร่องใหม่',
      contractorDefectResubmittedBody:
        'ข้อบกพร่อง #{n} ใน {project} ถูกส่งใหม่',
      contractorDefectCompletionRejectedTitle: 'ปฏิเสธการแก้ไข',
      contractorDefectCompletionRejectedBody:
        'การแก้ไขข้อบกพร่อง #{n} ใน {project} ถูกปฏิเสธ',
      contractorDefectClosedTitle: 'ปิดข้อบกพร่องแล้ว',
      contractorDefectClosedBody:
        'ข้อบกพร่อง #{n} ใน {project} ถูกปิดแล้ว',
      clientDefectDeclinedTitle: 'ปฏิเสธข้อบกพร่อง',
      clientDefectDeclinedBody:
        'ข้อบกพร่อง #{n} ใน {project} ถูกปฏิเสธ',
      clientDefectAcceptedTitle: 'รับข้อบกพร่องเข้าทำงาน',
      clientDefectAcceptedBody:
        'ข้อบกพร่อง #{n} ใน {project} ถูกรับเข้าทำงาน',
      clientDefectCompletedTitle: 'ทำเครื่องหมายว่าแก้เสร็จ',
      clientDefectCompletedBody:
        'ข้อบกพร่อง #{n} ใน {project} ถูกทำเครื่องหมายว่าแก้เสร็จ',
      clientProjectCompletionRequestedTitle: 'ลูกค้าขอปิดโครงการ',
      clientProjectCompletionRequestedBody:
        'ลูกค้าขอปิดโครงการ {project} ยืนยันบนหน้าโครงการ',
      contractorProjectCompletionRequestedTitle: 'ผู้รับเหมาขอปิดโครงการ',
      contractorProjectCompletionRequestedBody:
        'ผู้รับเหมาขอปิดโครงการ {project} ยืนยันบนหน้าโครงการ',
      clientProjectCompletionConfirmedTitle: 'ลูกค้ายืนยันการปิดโครงการ',
      clientProjectCompletionConfirmedBody:
        'ลูกค้ายืนยันการปิดโครงการ {project} โครงการปิดแล้ว',
      contractorProjectCompletionConfirmedTitle: 'ผู้รับเหมายืนยันการปิดโครงการ',
      contractorProjectCompletionConfirmedBody:
        'ผู้รับเหมายืนยันการปิดโครงการ {project} โครงการปิดแล้ว',
      contractorVerificationApprovedTitle: 'ยืนยันการตรวจสอบแล้ว',
      contractorVerificationApprovedBody:
        'การตรวจสอบของ {company} ได้รับการอนุมัติ ฟีเจอร์สำหรับผู้ที่ยืนยันแล้วใช้งานได้',
      contractorVerificationRejectedTitle: 'การตรวจสอบไม่ผ่าน',
      contractorVerificationRejectedBody:
        'การตรวจสอบของ {company} ไม่ผ่านการอนุมัติ',
      contractorVerificationRejectedBodyWithReason:
        'การตรวจสอบของ {company} ไม่ผ่านการอนุมัติ เหตุผล: {reason}',
      genericProjectBody: 'เกี่ยวข้องกับ {project}',
    },
  },
  footer: {
    copyright: '© {year} BuilTHAI. สงวนลิขสิทธิ์',
    legalNav: 'ข้อมูลทางกฎหมาย',
    privacyPolicy: 'นโยบายความเป็นส่วนตัว',
    termsOfService: 'เงื่อนไขการใช้บริการ',
    clientAgreement: 'ข้อตกลงลูกค้า',
    contractorAgreement: 'ข้อตกลงผู้รับเหมา',
    materials: 'แพลตฟอร์มวัสดุ',
    serviceAreas: 'พื้นที่ให้บริการ',
    services: 'บริการ',
    help: 'ช่วยเหลือ',
    forClients: 'สำหรับลูกค้า',
    forContractors: 'สำหรับผู้รับเหมา',
    followUs: 'ติดตามเรา',
    languageNav: 'ภาษา',
  },
  auth: {
    welcomeBack: 'ยินดีต้อนรับกลับ',
    createAccount: 'สร้างบัญชีของคุณ',
    signInSubtitle: 'เข้าสู่ระบบเพื่อจัดการโครงการและข้อเสนอจากผู้รับเหมา',
    signUpSubtitle: 'เข้าร่วม BuilTHAI เพื่อเผยแพร่โครงการหรือตอบรับการประมูล',
    fullName: 'ชื่อ-นามสกุล',
    showPassword: 'แสดงรหัสผ่าน',
    hidePassword: 'ซ่อนรหัสผ่าน',
    emailPlaceholder: 'you@example.com',
    roleLegend: 'บทบาทของคุณ',
    roleHint: 'เลือกได้หนึ่งบทบาทขึ้นไป คุณสามารถเปลี่ยนได้ภายหลัง',
    acquisitionLegend: 'คุณรู้จักเราจากที่ไหน?',
    acquisitionOptional: '(ไม่บังคับ)',
    acquisitionNone: 'ไม่ต้องการระบุ',
    acquisitionFacebook: 'Facebook',
    acquisitionInstagram: 'Instagram',
    acquisitionGoogle: 'Google',
    acquisitionReferral: 'จากคำแนะนำ',
    acquisitionOutreach: 'การติดต่อจาก BuilTHAI',
    acquisitionOther: 'อื่น ๆ',
    acquisitionOtherPlaceholder: 'บอกเราว่าคุณรู้จักเราจากที่ไหน',
    signingIn: 'กำลังเข้าสู่ระบบ…',
    creatingAccount: 'กำลังสร้างบัญชี…',
    createAccountButton: 'สร้างบัญชี',
    newToAnt: 'ใหม่กับ BuilTHAI?',
    createAnAccount: 'สร้างบัญชี',
    alreadyHaveAccount: 'มีบัญชีอยู่แล้ว?',
    signInFailed: 'เข้าสู่ระบบไม่สำเร็จ',
    signUpFailed: 'สร้างบัญชีไม่สำเร็จ',
    forgotPasswordLink: 'ลืมรหัสผ่าน?',
    forgotPasswordTitle: 'รีเซ็ตรหัสผ่าน',
    forgotPasswordSubtitle:
      'กรอกอีเมล แล้วเราจะส่งลิงก์ให้ตั้งรหัสผ่านใหม่',
    sendResetLink: 'ส่งลิงก์รีเซ็ต',
    sendingResetLink: 'กำลังส่ง…',
    forgotPasswordSent:
      'หากมีบัญชีที่ใช้อีเมลนี้ คุณจะได้รับลิงก์รีเซ็ตรหัสผ่านในไม่ช้า ตรวจสอบกล่องจดหมายและสแปม',
    forgotPasswordFailed: 'ส่งอีเมลรีเซ็ตรหัสผ่านไม่สำเร็จ ลองอีกครั้งภายหลัง',
    rememberedPassword: 'จำรหัสผ่านได้แล้ว?',
    verifyEmailDefault:
      'สร้างบัญชีแล้ว ตรวจสอบอีเมลและยืนยันที่อยู่อีเมลก่อนเข้าสู่ระบบ',
    resendVerificationHint: 'ไม่ได้รับอีเมล? เราส่งลิงก์ใหม่ให้ได้',
    resendVerification: 'ส่งอีเมลยืนยันอีกครั้ง',
    resendingVerification: 'กำลังส่ง…',
    resendVerificationCooldown: 'ส่งอีกครั้งใน {time}',
    resendVerificationSent:
      'หากมีบัญชีที่ใช้อีเมล {email} ลิงก์ยืนยันใหม่กำลังส่งไป ตรวจสอบกล่องจดหมายและสแปม',
    resendVerificationTooSoon:
      'อีเมลยืนยันฉบับถัดไปสามารถส่งได้อีกสักครู่',
    verifyEmailTitle: 'ตรวจสอบอีเมลของคุณ',
    verifyEmailLead:
      'เราส่งลิงก์ยืนยันไปที่ {email} แล้ว เปิดลิงก์เพื่อเปิดใช้งานบัญชี จากนั้นเข้าสู่ระบบ',
    verifyEmailSigninLead:
      'อีเมลนี้ยังไม่ได้รับการยืนยัน ลิงก์ยืนยันอยู่ใน {email} — เปิดลิงก์แล้วเข้าสู่ระบบ',
    verifyEmailGoToSignIn: 'ยืนยันแล้ว? เข้าสู่ระบบ',
    publishProjectNotice:
      'หากต้องการเผยแพร่โครงการ กรุณาสร้างบัญชี ข้อมูลที่กรอกไว้ถูกบันทึกแล้ว',
    roleClient: 'ลูกค้า',
    roleContractor: 'ผู้รับเหมา',
    roleDesigner: 'นักออกแบบ',
    roleClientDesc: 'ต้องการเผยแพร่โปรเจกต์และจ้างมืออาชีพ',
    roleContractorDesc: 'ต้องการค้นหาโปรเจกต์และยื่นข้อเสนอ',
    roleDesignerDesc: 'ต้องการให้บริการออกแบบและขอใบอนุญาต',
    requiredField: 'จำเป็นต้องกรอก',
    invalidEmail: 'กรอกอีเมลให้ถูกต้อง',
    passwordMin: 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร',
    acceptPrivacyPrefix: 'ฉันยอมรับ',
    acceptTermsPrefix: 'ฉันยอมรับ',
    acceptClientAgreementPrefix: 'ฉันยอมรับ',
    acceptContractorAgreementPrefix: 'ฉันยอมรับ',
    acceptLegalRequired:
      'โปรดยอมรับนโยบายความเป็นส่วนตัวและข้อตกลงสำหรับบทบาทที่เลือกเพื่อสร้างบัญชี',
  },
  home: {
    kicker: 'ตลาด BuilTHAI',
    title: 'โครงการก่อสร้าง',
    lead:
      'เรียกดูโอกาสการปรับปรุงและก่อสร้าง เผยแพร่โครงการของคุณ รับประมาณการเบื้องต้น และรวบรวมข้อเสนอจากผู้รับเหมา',
    addProject: 'เพิ่มโครงการ',
    signInToPublish: 'เข้าสู่ระบบเพื่อเผยแพร่',
    contractorPortal: 'พอร์ทัลผู้รับเหมา',
    ...homePage,
  },
  account: {
    title: 'บัญชีของคุณ',
    breadcrumb: 'บัญชี',
    signInPrompt: 'เข้าสู่ระบบเพื่อจัดการบัญชีและการแจ้งเตือน',
    loadFailed: 'โหลดการตั้งค่าไม่สำเร็จ',
    saveFailed: 'บันทึกไม่สำเร็จ',
    profile: 'โปรไฟล์',
    companyName: 'ชื่อบริษัท',
    name: 'ชื่อ',
    role: 'บทบาท',
    roleClient: 'ลูกค้า',
    roleContractor: 'ผู้รับเหมา',
    roleDesigner: 'ผู้ออกแบบ',
    roleAdmin: 'ผู้ดูแล',
    contractorHint: 'อัปเดตโปรไฟล์ผู้รับเหมาและความเชี่ยวชาญได้ที่',
    contractorPortal: 'พอร์ทัลผู้รับเหมา',
    designerHint: 'อัปเดตโปรไฟล์ผู้ออกแบบและความเชี่ยวชาญได้ที่',
    designerPortal: 'พอร์ทัลผู้ออกแบบ',
    emailNotifications: 'การแจ้งเตือนทางอีเมล',
    emailNotificationsHint:
      'เลือกการอัปเดตที่เราส่งไปยัง {email} คุณสามารถปิดทั้งหมดได้ตลอดเวลา',
    allEmailNotifications: 'การแจ้งเตือนทางอีเมลทั้งหมด',
    allEmailNotificationsDesc: 'สวิตช์หลักสำหรับอีเมลจาก BuilTHAI',
    bidsOnProjects: 'การประมูลในโครงการของฉัน',
    bidsOnProjectsDesc:
      'ใบสมัคร ข้อเสนอ และข้อความใหม่จากผู้รับเหมา',
    myBidActivity: 'กิจกรรมการประมูลของฉัน',
    myBidActivityDesc:
      'ข้อความจากลูกค้า ข้อเสนอตอบกลับ และผลการประมูล',
    matchingProjects: 'โครงการใหม่ที่ตรงกับความเชี่ยวชาญ',
    matchingProjectsDesc:
      'โครงการที่ตรงกับความเชี่ยวชาญของคุณ (สูงสุด {cap} อีเมลต่อวัน)',
    rolesHeading: 'บทบาทของคุณ',
    rolesHint:
      'เพิ่มบทบาทเพื่อเผยแพร่โครงการในฐานะลูกค้า หรือประมูลในฐานะผู้รับเหมา/ผู้ออกแบบ',
    becomeClient: 'เป็นลูกค้า',
    becomeContractor: 'เป็นผู้รับเหมา',
    becomeDesigner: 'เป็นผู้ออกแบบ',
    becomeClientTitle: 'เป็นลูกค้า',
    becomeContractorTitle: 'เป็นผู้รับเหมา',
    becomeDesignerTitle: 'เป็นผู้ออกแบบ',
    becomeClientLead:
      'เผยแพร่โครงการ รับข้อเสนอ และจัดการสัญญา ยอมรับ Client Agreement เพื่อดำเนินการต่อ',
    becomeContractorLead:
      'ประมูลงานก่อสร้างหลังจากตั้งค่าโปรไฟล์บริษัทและยืนยันตัวตน ยอมรับ Contractor Agreement เพื่อดำเนินการต่อ',
    becomeDesignerLead:
      'ประมูลงานออกแบบหลังจากตั้งค่าโปรไฟล์บริษัทและยืนยันตัวตน ยอมรับ Contractor Agreement เพื่อดำเนินการต่อ',
    becomeRoleConfirm: 'เพิ่มบทบาท',
    becomeRoleAcceptRequired: 'กรุณายอมรับข้อตกลงเพื่อดำเนินการต่อ',
    becomeRoleFailed: 'เพิ่มบทบาทไม่สำเร็จ กรุณาลองอีกครั้ง',
    roleAdded: 'เพิ่มบทบาทแล้ว',
    allRolesEnabled: 'คุณมีบทบาทที่ใช้ได้ครบแล้ว',
  },
  emailUnsubscribe: {
    brand: 'BuilTHAI',
    titleLoading: 'ยกเลิกการสมัคร',
    titleOk: 'ยกเลิกการสมัครแล้ว',
    titleError: 'ยกเลิกการสมัครไม่สำเร็จ',
    loading: 'กำลังยกเลิกการสมัคร…',
    missingToken: 'ลิงก์ยกเลิกการสมัครหายไปหรือไม่ถูกต้อง',
    success:
      'คุณจะไม่ได้รับอีเมลแจ้งโครงการที่ตรงกันอีก คุณสามารถเปิดใหม่ได้ที่ บัญชี → การแจ้งเตือน',
    genericError:
      'ยกเลิกการสมัครไม่ได้ในขณะนี้ กรุณาลองใหม่ภายหลัง',
    expiredError:
      'ยกเลิกการสมัครไม่ได้ ลิงก์อาจหมดอายุแล้ว',
    openAccount: 'เปิดการตั้งค่าบัญชี',
    home: 'หน้าแรก',
  },
  ...extendedNamespaces,
};
