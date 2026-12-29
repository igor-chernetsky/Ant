import type { Messages } from './en';
import { ruExtended } from './ru-extended';

const { homePage, common: commonExtended, ...extendedNamespaces } = ruExtended;

export const ru: Messages = {
  common: {
    cancel: 'Отмена',
    confirm: 'Подтвердить',
    pleaseWait: 'Подождите…',
    close: 'Закрыть',
    loading: 'Загрузка…',
    email: 'Email',
    password: 'Пароль',
    home: 'Главная',
    optional: 'Необязательно',
    saved: 'Сохранено',
    dash: '—',
    ...commonExtended,
  },
  header: {
    admin: 'Админ',
    contractors: 'Подрядчики',
    supplyRegistry: 'Реестр',
    messages: "Переписки",
    signatureRequests: 'Запросы на подпись',
    settings: 'Настройки',
    ads: 'Реклама',
    projectsTable: 'Таблица проектов',
    clients: 'Клиенты',
    contractor: 'Подрядчик',
    designer: 'Проектировщик',
    account: 'Аккаунт',
    materials: 'Материалы',
    projects: 'Проекты',
    help: 'Помощь',
    contactUs: 'Связаться с нами',
    contactDialogLead:
      'Напишите нам на email или отправьте сообщение через форму ниже.',
    contactSendEmail: 'Написать на email',
    contactMessageOn: 'Написать нам в {channel}',
    contactOrSendForm: 'Или отправьте сообщение',
    contactFormContact: 'Email или телефон',
    contactFormContactPlaceholder: 'you@example.com или +66 ...',
    contactFormMessage: 'Сообщение',
    contactFormMessagePlaceholder: 'Чем мы можем помочь?',
    contactFormSubmit: 'Отправить',
    contactFormSent: 'Сообщение отправлено. Мы скоро ответим.',
    contactFormSentButton: 'Сообщение отправлено',
    contactFormSendFailed: 'Не удалось отправить сообщение',
    primaryNav: 'Основная навигация',
    menu: 'Меню',
    openMenu: 'Открыть меню',
    closeMenu: 'Закрыть меню',
    createProject: 'Создать проект',
    signIn: 'Войти',
    signOut: 'Выйти',
    signedIn: 'Вы вошли',
    language: 'Язык',
    lang_en: 'English',
    lang_th: 'ไทย',
    lang_ru: 'Русский',
  },
  notifications: {
    title: 'Уведомления',
    ariaLabel: 'Уведомления',
    empty: 'Пока нет уведомлений.',
    markAllRead: 'Прочитать все',
    open: 'Открыть',
    kinds: {
      clientBidSubmittedTitle: 'Получено коммерческое предложение',
      clientBidSubmittedBody:
        '{company} отправил(а) КП по проекту {project} ({amount} THB).',
      clientBidEnrolledTitle: 'Новая заявка на тендер',
      clientBidEnrolledBody:
        '{company} записался претендентом №{n} на {project}.',
      clientClarificationQuestionsTitle: 'Получены уточняющие вопросы',
      clientClarificationQuestionsBody:
        '{company} отправил(а) уточняющие вопросы ({count}) по проекту {project}.',
      clientBidMessageTitle: 'Новое сообщение по проекту',
      clientBidMessageBody: '{project}: {preview}',
      clientTenderDeadlineTitle: 'Срок приёма заявок истёк',
      clientTenderDeadlineBody:
        'Срок приёма заявок по проекту {project} закончился.',
      clientDeclinedProposalTitle: 'Подрядчик отказался от КП',
      clientDeclinedProposalBody:
        '{company} отказался подавать КП по проекту {project}.',
      contractorCounterOfferTitle: 'Получено встречное предложение',
      contractorBidSelectedTitle: 'Вас выбрали',
      contractTermsUpdatedTitle: 'Условия договора обновлены',
      contractTermsUpdatedBody:
        'Условия договора по проекту {project} обновлены. Проверьте и при необходимости подпишите снова.',
      contractCustomFileUpdatedBody:
        'Загружен свой файл договора по проекту {project}. Предыдущие подписи сброшены.',
      contractPartySignedTitle: 'Добавлена подпись к договору',
      contractFullySignedTitle: 'Договор полностью подписан',
      contractAddendumCreatedTitle: 'Создано дополнительное соглашение',
      contractAddendumCreatedBody:
        '«{addendum}» создано по проекту {project}. Сначала подписывает подрядчик.',
      contractAddendumPartySignedTitle: 'Подпись по допсоглашению',
      contractAddendumPartySignedBody:
        'Сторона подписала «{addendum}» по проекту {project}.',
      contractAddendumFullySignedTitle: 'Допсоглашение полностью подписано',
      contractAddendumFullySignedBody:
        '«{addendum}» полностью подписано по проекту {project}.',
      adminSignatureRequestCreatedTitle: 'Запрос на авторизацию подписи',
      adminSignatureRequestCreatedBody:
        '{company} запросил авторизацию подписи по проекту {project}.',
      contractorSignatureRequestApprovedTitle: 'Подписание разрешено',
      contractorSignatureRequestApprovedBody:
        'Вы можете подписать договор по проекту {project}.',
      contractorSignatureRequestRejectedTitle: 'Запрос на подпись отклонён',
      contractorSignatureRequestRejectedBody:
        'Ваш запрос на авторизацию по проекту {project} отклонён.',
      clientProgressClaimSubmittedTitle: 'Получен progress claim',
      clientProgressClaimSubmittedBody:
        '{company} отправил(а) claim #{n} по проекту {project} ({amount} THB).',
      contractorProgressClaimApprovedTitle: 'Progress claim утверждён',
      contractorProgressClaimApprovedBody:
        'Claim #{n} по проекту {project} утверждён ({amount} THB).',
      contractorProgressClaimRejectedTitle: 'Progress claim отклонён',
      contractorProgressClaimRejectedBody:
        'Claim #{n} по проекту {project} отклонён.',
      contractorAdvancePaymentSlipAttachedTitle: 'Платёжки по авансу отправлены',
      contractorAdvancePaymentSlipAttachedBody:
        'Заказчик отправил {count} платёжк(и) по авансу на {project} ({amount} THB).',
      contractorProgressClaimPaymentSlipAttachedTitle: 'Платёжки отправлены',
      contractorProgressClaimPaymentSlipAttachedBody:
        'Заказчик отправил {count} платёжк(и) по claim #{n} на {project} ({amount} THB).',
      contractorDefectReportedTitle: 'Сообщён дефект',
      contractorDefectReportedBody:
        'По проекту {project} сообщён дефект №{n}.',
      contractorDefectResubmittedTitle: 'Дефект отправлен снова',
      contractorDefectResubmittedBody:
        'Дефект №{n} по проекту {project} отправлен снова.',
      contractorDefectCompletionRejectedTitle: 'Исправление отклонено',
      contractorDefectCompletionRejectedBody:
        'Исправление дефекта №{n} по проекту {project} отклонено.',
      contractorDefectClosedTitle: 'Дефект закрыт',
      contractorDefectClosedBody:
        'Дефект №{n} по проекту {project} закрыт.',
      clientDefectDeclinedTitle: 'Дефект отклонён',
      clientDefectDeclinedBody:
        'Дефект №{n} по проекту {project} отклонён.',
      clientDefectAcceptedTitle: 'Дефект принят в работу',
      clientDefectAcceptedBody:
        'Дефект №{n} по проекту {project} принят в работу.',
      clientDefectCompletedTitle: 'Дефект отмечен выполненным',
      clientDefectCompletedBody:
        'Дефект №{n} по проекту {project} отмечен выполненным.',
      clientProjectCompletionRequestedTitle: 'Заказчик запросил завершение проекта',
      clientProjectCompletionRequestedBody:
        'Заказчик запросил завершение проекта {project}. Подтвердите на странице проекта.',
      contractorProjectCompletionRequestedTitle: 'Подрядчик запросил завершение проекта',
      contractorProjectCompletionRequestedBody:
        'Подрядчик запросил завершение проекта {project}. Подтвердите на странице проекта.',
      clientProjectCompletionConfirmedTitle: 'Заказчик подтвердил завершение проекта',
      clientProjectCompletionConfirmedBody:
        'Заказчик подтвердил завершение проекта {project}. Проект закрыт.',
      contractorProjectCompletionConfirmedTitle: 'Подрядчик подтвердил завершение проекта',
      contractorProjectCompletionConfirmedBody:
        'Подрядчик подтвердил завершение проекта {project}. Проект закрыт.',
      contractorVerificationApprovedTitle: 'Верификация подтверждена',
      contractorVerificationApprovedBody:
        'Верификация «{company}» подтверждена. Проверенные функции доступны.',
      contractorVerificationRejectedTitle: 'Верификация не подтверждена',
      contractorVerificationRejectedBody:
        'Верификация «{company}» не подтверждена.',
      contractorVerificationRejectedBodyWithReason:
        'Верификация «{company}» не подтверждена. Причина: {reason}',
      genericProjectBody: 'Связано с проектом {project}.',
    },
  },
  footer: {
    copyright: '© {year} BuilTHAI. Все права защищены.',
    legalNav: 'Правовая информация',
    privacyPolicy: 'Политика конфиденциальности',
    termsOfService: 'Условия использования',
    clientAgreement: 'Клиентское соглашение',
    contractorAgreement: 'Соглашение подрядчика',
    materials: 'Площадки стройматериалов',
    serviceAreas: 'Регионы',
    services: 'Услуги',
    help: 'Помощь',
    forClients: 'Для заказчиков',
    forContractors: 'Для подрядчиков',
    followUs: 'Мы в соцсетях',
    languageNav: 'Языки',
  },
  auth: {
    welcomeBack: 'С возвращением',
    createAccount: 'Создайте аккаунт',
    signInSubtitle:
      'Войдите, чтобы управлять проектами и предложениями подрядчиков.',
    signUpSubtitle:
      'Присоединяйтесь к BuilTHAI — публикуйте проекты или участвуйте в тендерах.',
    fullName: 'Полное имя',
    showPassword: 'Показать пароль',
    hidePassword: 'Скрыть пароль',
    emailPlaceholder: 'you@example.com',
    roleLegend: 'Ваши роли',
    roleHint: 'Выберите одну или несколько ролей. Позже можно изменить.',
    acquisitionLegend: 'Откуда вы о нас узнали?',
    acquisitionOptional: '(необязательно)',
    acquisitionNone: 'Не хочу указывать',
    acquisitionFacebook: 'Facebook',
    acquisitionInstagram: 'Instagram',
    acquisitionGoogle: 'Google',
    acquisitionReferral: 'По рекомендации',
    acquisitionOutreach: 'Приглашение от BuilTHAI',
    acquisitionOther: 'Другое',
    acquisitionOtherPlaceholder: 'Расскажите, как вы о нас узнали',
    signingIn: 'Вход…',
    creatingAccount: 'Создание аккаунта…',
    createAccountButton: 'Создать аккаунт',
    newToAnt: 'Впервые в BuilTHAI?',
    createAnAccount: 'Создать аккаунт',
    alreadyHaveAccount: 'Уже есть аккаунт?',
    signInFailed: 'Не удалось войти',
    signUpFailed: 'Не удалось зарегистрироваться',
    forgotPasswordLink: 'Забыли пароль?',
    forgotPasswordTitle: 'Сброс пароля',
    forgotPasswordSubtitle:
      'Укажите email — мы отправим ссылку для выбора нового пароля.',
    sendResetLink: 'Отправить ссылку',
    sendingResetLink: 'Отправка…',
    forgotPasswordSent:
      'Если аккаунт с таким email существует, вы получите ссылку для сброса пароля. Проверьте почту и папку «Спам».',
    forgotPasswordFailed:
      'Не удалось отправить письмо для сброса пароля. Попробуйте позже.',
    rememberedPassword: 'Вспомнили пароль?',
    verifyEmailDefault:
      'Аккаунт создан. Проверьте почту и подтвердите адрес перед входом.',
    resendVerificationHint:
      'Письмо не пришло? Можно отправить новую ссылку.',
    resendVerification: 'Отправить письмо ещё раз',
    resendingVerification: 'Отправляем…',
    resendVerificationCooldown: 'Повторить через {time}',
    resendVerificationSent:
      'Если аккаунт с адресом {email} существует, новая ссылка для подтверждения уже в пути. Проверьте почту и папку «Спам».',
    resendVerificationTooSoon:
      'Следующее письмо верификации можно отправить чуть позже.',
    verifyEmailTitle: 'Проверьте почту',
    verifyEmailLead:
      'Мы отправили ссылку для подтверждения на {email}. Перейдите по ней, чтобы активировать аккаунт, и затем войдите.',
    verifyEmailSigninLead:
      'Этот адрес ещё не подтверждён. Ссылка для подтверждения ждёт в {email} — перейдите по ней и войдите.',
    verifyEmailGoToSignIn: 'Уже подтвердили? Войдите',
    publishProjectNotice:
      'Чтобы опубликовать проект, создайте аккаунт. Всё, что вы заполнили, сохранено.',
    roleClient: 'Заказчик',
    roleContractor: 'Подрядчик',
    roleDesigner: 'Дизайнер',
    roleClientDesc: 'Хочу опубликовать проект и нанять специалистов.',
    roleContractorDesc: 'Хочу находить проекты и подавать предложения.',
    roleDesignerDesc:
      'Хочу предлагать услуги проектирования и оформления разрешений.',
    requiredField: 'Это поле обязательно',
    invalidEmail: 'Введите корректный email',
    passwordMin: 'Пароль должен быть не короче 8 символов',
    acceptPrivacyPrefix: 'Я принимаю',
    acceptTermsPrefix: 'Я принимаю',
    acceptClientAgreementPrefix: 'Я принимаю',
    acceptContractorAgreementPrefix: 'Я принимаю',
    acceptLegalRequired:
      'Чтобы создать аккаунт, примите Политику конфиденциальности и соглашение(я) для выбранной роли.',
  },
  home: {
    kicker: 'Маркетплейс BuilTHAI',
    title: 'Строительные проекты',
    lead:
      'Просматривайте ремонт и строительство. Публикуйте проект, получайте ориентировочные сметы и собирайте предложения подрядчиков.',
    addProject: 'Добавить проект',
    signInToPublish: 'Войти, чтобы опубликовать',
    contractorPortal: 'Кабинет подрядчика',
    ...homePage,
  },
  account: {
    title: 'Ваш аккаунт',
    breadcrumb: 'Аккаунт',
    signInPrompt: 'Войдите, чтобы управлять аккаунтом и уведомлениями.',
    loadFailed: 'Не удалось загрузить настройки',
    saveFailed: 'Не удалось сохранить',
    profile: 'Профиль',
    companyName: 'Название компании',
    name: 'Имя',
    role: 'Роль',
    roleClient: 'Заказчик',
    roleContractor: 'Подрядчик',
    roleDesigner: 'Проектировщик',
    roleAdmin: 'Админ',
    contractorHint:
      'Обновить профиль подрядчика и специализации можно в',
    contractorPortal: 'кабинете подрядчика',
    designerHint:
      'Обновить профиль проектировщика и специализации можно в',
    designerPortal: 'кабинете проектировщика',
    emailNotifications: 'Email-уведомления',
    emailNotificationsHint:
      'Выберите, какие письма отправлять на {email}. Всё можно отключить в любой момент.',
    allEmailNotifications: 'Все email-уведомления',
    allEmailNotificationsDesc: 'Главный переключатель писем от BuilTHAI',
    bidsOnProjects: 'Ставки по моим проектам',
    bidsOnProjectsDesc:
      'Новые заявки, предложения и сообщения от подрядчиков',
    myBidActivity: 'Моя активность в тендерах',
    myBidActivityDesc:
      'Сообщения заказчика, встречные предложения и итоги тендера',
    matchingProjects: 'Подходящие новые проекты',
    matchingProjectsDesc:
      'Проекты по вашим специализациям (до {cap} писем в день)',
    rolesHeading: 'Ваши роли',
    rolesHint:
      'Добавьте роль, чтобы публиковать проекты как заказчик или участвовать в тендерах как подрядчик/проектировщик.',
    becomeClient: 'Стать заказчиком',
    becomeContractor: 'Стать подрядчиком',
    becomeDesigner: 'Стать проектировщиком',
    becomeClientTitle: 'Стать заказчиком',
    becomeContractorTitle: 'Стать подрядчиком',
    becomeDesignerTitle: 'Стать проектировщиком',
    becomeClientLead:
      'Публикуйте проекты, получайте предложения и ведите договоры. Чтобы продолжить, примите Client Agreement.',
    becomeContractorLead:
      'Участвуйте в строительных тендерах после заполнения профиля и верификации. Чтобы продолжить, примите Contractor Agreement.',
    becomeDesignerLead:
      'Участвуйте в тендерах на проектирование после заполнения профиля и верификации. Чтобы продолжить, примите Contractor Agreement.',
    becomeRoleConfirm: 'Добавить роль',
    becomeRoleAcceptRequired: 'Примите соглашение, чтобы продолжить.',
    becomeRoleFailed: 'Не удалось добавить роль. Попробуйте ещё раз.',
    roleAdded: 'Роль добавлена',
    allRolesEnabled: 'У вас уже есть все доступные роли.',
  },
  emailUnsubscribe: {
    brand: 'BuilTHAI',
    titleLoading: 'Отписка',
    titleOk: 'Вы отписаны',
    titleError: 'Не удалось отписаться',
    loading: 'Отписываем…',
    missingToken: 'Ссылка для отписки отсутствует или недействительна.',
    success:
      'Вы больше не будете получать письма о подходящих проектах. Включить их снова можно в Аккаунт → Уведомления.',
    genericError:
      'Сейчас не удалось отписаться. Попробуйте позже.',
    expiredError:
      'Не удалось отписаться. Возможно, срок действия ссылки истёк.',
    openAccount: 'Открыть настройки аккаунта',
    home: 'На главную',
  },
  ...extendedNamespaces,
};
