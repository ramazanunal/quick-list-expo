/**
 * English strings: the source every other language follows. A language file
 * must have every key here (TypeScript checks), so nothing shows untranslated.
 * Functions build sentences that contain numbers or names.
 */
export const en = {
  common: {
    cancel: "Cancel",
    save: "Save",
    ok: "OK",
    done: "Done",
    delete: "Delete",
    remove: "Remove",
    edit: "Edit",
    close: "Close",
    back: "Back",
    tryAgain: "Please try again.",
    pleaseWait: "Please wait…",
    appName: "Quick List",
  },

  dates: {
    today: "Today",
    yesterday: "Yesterday",
    tomorrow: "Tomorrow",
  },

  signIn: {
    createFailed: "Couldn't create account",
    signInFailed: "Couldn't sign in",
    resetTitle: "Reset password",
    enterEmailFirst: "Enter your email address first.",
    checkEmail: "Check your email",
    resetSent: (email: string) =>
      `If an account exists for ${email}, we sent a link to reset its password.`,
    resetFailed: "Couldn't send reset email",
    welcome: "Welcome to Quick List",
    tagline: "Your lists, synced across all your devices.",
    signIn: "Sign in",
    signUp: "Sign up",
    nameOptional: "Name (optional)",
    createAccount: "Create account",
    forgot: "Forgot password?",
    or: "or",
    google: "Continue with Google",
  },

  permissions: {
    camera:
      "Quick List needs access to your camera. You can allow it in your phone's settings.",
    calendar:
      "Quick List needs access to your calendar to add events. You can allow it in your phone's settings.",
    microphone:
      "Quick List needs access to your microphone to record voice notes. You can allow it in your phone's settings.",
  },

  reminders: {
    startingNow: "Starting now",
    startsIn: (when: string) => `Starts in ${when}`,
    snoozed: "Snoozed reminder",
    channels: {
      all: "Event reminders",
      soundOnly: "Event reminders (no vibration)",
      vibrateOnly: "Event reminders (vibrate only)",
      silent: "Event reminders (silent)",
    },
    customChannel: (sound: string) => `Event reminders (${sound})`,
    openList: "Open list",
    dismiss: "Dismiss",
    snooze: (n: number) => `Snooze ${n} min`,
  },

  photoSheet: {
    title: "Profile photo",
    camera: "Camera",
    gallery: "Gallery",
    useGoogle: "Use Google photo",
  },

  tabs: {
    create: "Create list",
    lists: "Lists",
  },

  create: {
    empty:
      "Type below to start a new list. It's named after the first item, and you can rename it later.",
    startNew: "Start a new list",
    untitled: "Untitled list",
  },

  home: {
    cancelSelection: "Cancel selection",
    deleteSelected: (n: number) =>
      `Delete ${n} selected ${n === 1 ? "list" : "lists"}`,
    calendar: "Calendar",
    noLists: "No lists yet",
    noneFound: "No lists found",
    noListsHint: "Tap + to create your first list.",
    noneFoundHint: "Try another search or choose a different filter.",
    newList: "New list",
    editGroup: "Edit group",
    editList: "Edit list",
    deleteGroup: "Delete group",
    newGroup: "New group",
    deleteGroupTitle: (name: string) => `Delete "${name}"?`,
    deleteListsTitle: (n: number) =>
      n === 1 ? "Delete this list?" : `Delete ${n} lists?`,
    deleteGroupMessage:
      "The lists in this group won't be deleted. They stay in All.",
    deleteListsMessage: (n: number) =>
      `All items in ${n === 1 ? "this list" : "these lists"} will be deleted too.`,
    /** Names shown for the groups every account starts with. */
    defaultGroups: { Personal: "Personal", Work: "Work", Shopping: "Shopping" },
    listsInGroup: "Lists in this group",
    groupName: "Group name",
    groupExample: "e.g. Family",
    enterGroupName: "Enter a group name.",
    reserved: (name: string) => `"${name}" is reserved.`,
    groupExists: "A group with this name already exists.",
    movesFrom: (group: string) => `Moves from ${group}`,
    inGroup: (group: string) => `In ${group}`,
    noGroup: "None",
    create: "Create",
    listName: "List name",
    icon: "Icon",
    group: "Group",
    searchLists: "Search lists",
    search: "Search",
    clearSearch: "Clear search",
    groupHint: "Long press to edit or delete this group",
    all: "All",
    listLabel: (name: string, left: number) =>
      `${name}, ${left} ${left === 1 ? "item" : "items"} left`,
    selectHint: "Selects or deselects this list",
    openHint: "Opens the list. Long press to select lists.",
  },

  list: {
    copyFailed: "Couldn't copy",
    copyText: "Copy text",
    shareFailed: "Couldn't share",
    attachFailed: "Couldn't add the attachment",
    editEvent: "Edit event",
    editItem: "Edit item",
    deleteSelected: (n: number) =>
      `Delete ${n} selected ${n === 1 ? "item" : "items"}`,
    closeSearch: "Close search",
    searchList: "Search this list",
    searchPlaceholder: "Search…",
    mediaLabel: "Media, links and docs",
    noMatch: (query: string) => `No items match “${query}”.`,
    empty: "No items yet. Type below to add one.",
    voiceMessage: "Voice message",
    uploadFailed: "Upload failed",
    tooLarge: (name: string) => `"${name}" is larger than 100 MB.`,
    photo: "Photo",
    video: "Video",
    noItems: "No items yet",
    retryUpload: "Retry upload",
    cancelUpload: "Cancel upload",
    selectHint: "Selects or deselects this item",
    toggleHint: "Toggles done. Long press to select items.",
    addToCalendar: "Add event to phone calendar",
    calendarFailed: "Couldn't add to your calendar",
    reminder: (when: string) => `Reminder: ${when}`,
    tapToAdd: "Tap to add to calendar",
    voiceNote: "Voice note",
    cancelEditing: "Cancel editing",
    addItemPlaceholder: "Add an item",
    attach: "Attach",
    createEvent: "Create event",
    addItem: "Add item",
    recordVoice: "Record voice note",
    deleteOne: "Delete item?",
    deleteMany: (n: number) => `Delete ${n} items?`,
    deleteFilesToo:
      "Photos, videos, voice notes and files in them will be deleted too.",
  },

  repeat: {
    every: (every: number, unit: "day" | "week" | "month" | "year") =>
      every === 1 ? `Every ${unit}` : `Every ${every} ${unit}s`,
  },

  offsets: {
    atTime: "At time",
    atEvent: "At the time of the event",
    days: (n: number) => (n === 1 ? "1 day" : `${n} days`),
    hours: (n: number) => (n === 1 ? "1 hour" : `${n} hours`),
    mins: (n: number) => `${n} min`,
    before: (label: string) => `${label} before`,
  },

  calendar: {
    events: "Events",
    noneOnDay: "No events on this day.",
    upcoming: "Upcoming",
    past: "Past",
    addOnDay: "Add event on this day",
    noUpcoming:
      "No upcoming events. Tap + to add one, or long press an event to edit it.",
    noPast: "No past events.",
    newEvent: "New event",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    eventCount: (n: number) => (n === 1 ? "1 event" : `${n} events`),
    remindersOff: "Reminders are off",
    remindersOffMessage:
      "Allow notifications for Quick List in your phone's settings to get event reminders.",
    exactTitle: "Get reminders on time?",
    exactMessage:
      'Without the "Alarms & reminders" permission, Android may deliver reminders several minutes late. Turn it on for Quick List on the next screen.',
    turnOn: "Turn on",
    done: "done",
    passed: "passed",
    inList: (name: string) => `in ${name}`,
    openEditHint: "Opens the list. Long press to edit.",
    openHint: "Opens the list",
  },

  event: {
    customTime: "Custom time",
    date: "Date",
    time: "Time",
    name: "Event name",
    listLabel: (name: string | null) => `List: ${name ?? "none"}`,
    chooseList: "Choose a list",
    noLists: "No lists yet. Create one on the home screen first.",
    repeat: "Repeat",
    never: "Never",
    custom: "Custom…",
    every: "Every",
    fewer: "Fewer",
    more: "More",
    unit: (unit: "day" | "week" | "month" | "year", n: number) =>
      n === 1 ? unit : `${unit}s`,
    passed: "This time has already passed, so there will be no reminder.",
    reminderPassed:
      "That reminder time has already passed. Pick a shorter one.",
    remindMe: "Remind me",
    off: "Off",
    whenToRemind: "When to remind",
    changeReminder: "Changes the reminder time",
    remindsYou: (date: string, time: string, when: string) =>
      `Reminds you ${date} at ${time} (${when})`,
    atEvent: "at the event",
    addToCalendar: "Add to phone calendar",
  },

  storeErrors: {
    title: "Something went wrong",
    message: (action: string) => `Couldn't ${action}. Please try again.`,
    actions: {
      setUpAccount: "set up your account",
      loadGroups: "load your groups",
      loadLists: "load your lists",
      saveGroup: "save the group",
      deleteGroup: "delete the group",
      createList: "create the list",
      saveList: "save the list",
      addItem: "add the item",
      addEvent: "add the event",
      editItem: "edit the item",
      saveEvent: "save the event",
      updateItem: "update the item",
      deleteItems: "delete the items",
      addAttachment: "add the attachment",
      loadItems: "load the items",
      deleteList: "delete the list",
      deleteLists: "delete the lists",
    },
  },

  attach: {
    document: "Document",
    camera: "Camera",
    gallery: "Gallery",
    audio: "Audio",
    event: "Event",
  },

  media: {
    media: "Media",
    audio: "Audio",
    docs: "Docs",
    links: "Links",
    noMedia: "No photos or videos yet.",
    noAudio: "No voice notes or audio yet.",
    noDocs: "No documents yet.",
    noLinks: "No links yet.",
    open: (name: string) => `Open ${name}`,
    playVideo: "Play video",
    openPhoto: "Open photo",
    play: "Play",
    pause: "Pause",
    position: "Playback position",
    speed: (speed: number) => `Playback speed ${speed} times`,
    speedHint: "Changes the playback speed",
    recordFailed: "Couldn't start recording. Please try again.",
    saveVoiceFailed: "Couldn't save the voice note. Please try again.",
    cancelRecording: "Cancel recording",
    recordingLabel: (duration: string) => `Recording, ${duration}`,
    recording: "Recording…",
    sendVoice: "Send voice note",
    noSharing: "Sharing isn't available on this device.",
    share: "Share",
    download: "Download",
    openFailed: "Couldn't open the file",
    downloadingVideo: "Downloading video",
    retry: "Retry",
    mute: "Mute",
    unmute: "Unmute",
    fullscreen: "Full screen",
    back10: "Back 10 seconds",
    forward10: "Forward 10 seconds",
    replay: "Replay",
    downloadFailed: "Couldn't download",
    openLinkFailed: "Couldn't open link",
  },

  settings: {
    title: "Settings",
    profileLabel: (name: string) => `Profile: ${name}`,
    noName: "No name",
    addYourName: "Add your name",
    account: "Account",
    accountSubtitle: "Password, sign-in methods, delete account",
    lists: "Lists",
    listsSubtitle: "Date and time format",
    notifications: "Notifications",
    remindersOff: "Event reminders off",
    fullPageSubtitle: "Full-page alerts, snooze",
    bannerSubtitle: "Banners, sound, vibration",
    theme: "Theme",
    themeSubtitle: (style: string) => `${style} · font size, wallpaper`,
    language: "Language",
    languageSystem: (name: string) => `Phone's language (${name})`,
    help: "Help & feedback",
    helpSubtitle: "How to use Quick List, send feedback, app info",
    version: (version: string) => `Quick List · version ${version}`,
  },

  /** App style names (Settings → Theme), by style id. */
  styles: {
    classic: "Green",
    ocean: "Ocean",
    sunset: "Sunset",
    lavender: "Lavender",
    graphite: "Graphite",
  } as Record<string, string>,

  theme: {
    title: "Theme",
    photoFailed: "Couldn't use that photo",
    preview: "Preview",
    previewItems: ["Buy milk", "Call mom at 6 🎉"],
    style: "Style",
    wholeApp: "Apply to the whole app",
    wholeAppOn: "Colors, icons, headers and settings use this style",
    wholeAppOff: "Only the inside of lists uses this style",
    wholeAppLabel: "Apply style to the whole app",
    fontSize: "Font size",
    fontSizes: { small: "Small", medium: "Medium", large: "Large" },
    wallpaper: "Wallpaper",
    changePhoto: "Change photo",
    choosePhoto: "Choose a photo",
    openingPhotos: "Opening your photos…",
    photoHint: "Use your own picture as wallpaper",
    removePhoto: "Remove photo",
    wallpaperColor: "Wallpaper color",
    bubble: "Message bubble",
    bubbleColor: "Bubble color",
    textColor: "Text color",
    reset: "Reset to default",
    resetHint: "Lavender style, medium text, no photo, no custom colors",
    styleColor: "Use the style's color",
    auto: "Auto",
    create: "Create",
    createStyle: "Create your own style",
    newStyle: "New style",
    editStyle: "Edit style",
    editStyleHint: "Long press to edit",
    styleName: "Style name",
    wallpaperPhoto: "Wallpaper photo (optional)",
    photoNote: "The photo is kept on this phone only.",
    accentColor: "Accent color",
    darkNote:
      "The accent colors buttons and icons; the wallpaper color tints headers and pages.",
    deleteStyleTitle: (name: string) => `Delete "${name}"?`,
    customColor: "Custom color",
    customColorHint: "Opens a picker for any color",
    hexCode: "Hex color code",
    red: "Red",
    green: "Green",
    blue: "Blue",
  },

  listsSettings: {
    dateAndTime: "Date and time",
    dateFormat: "Date format",
    timeFormat: "Time format",
    automatic: "Automatic",
    hour12: "12-hour",
    hour24: "24-hour",
    regionFormat: (example: string) => `Your region's format · ${example}`,
    phoneSetting: (example: string) => `Your phone's setting · ${example}`,
    footnote:
      "Used for the dates and times on your lists and items. Your choices are saved to your account and apply on all your devices.",
  },

  account: {
    title: "Account",
    signOutTitle: "Sign out?",
    signOutMessage: "Your lists stay saved in your account.",
    signOut: "Sign out",
    signOutFailed: "Couldn't sign out",
    signIn: "Sign-in",
    emailAddress: "Email address",
    noEmail: "No email",
    signInMethods: "Sign-in methods",
    emailAndPassword: "Email and password",
    unknown: "Unknown",
    changePassword: "Change password",
    googleOnly:
      "You sign in with Google, so there's no Quick List password to change.",
    deleteAccount: "Delete account",
  },

  help: {
    title: "Help & feedback",
    howTo: "How to use Quick List",
    tips: [
      {
        title: "Create a list",
        text: "Tap the + button on the home screen. Pick an emoji, a color and a group.",
      },
      {
        title: "Add items",
        text: "Open a list and type in the box at the bottom, like sending a message.",
      },
      {
        title: "Tick items off",
        text: "Tap an item to mark it done. Tap it again to undo.",
      },
      {
        title: "Select and delete",
        text: "Long-press a list or an item to select it, then tap more to select several. Tap the trash icon to delete.",
      },
      {
        title: "Groups",
        text: "Use the tabs above your lists to filter by group. Long-press a group to rename or delete it.",
      },
      {
        title: "Links",
        text: "Paste a link into an item and Quick List shows a preview of the page.",
      },
    ],
    feedback: "Feedback",
    sendFeedback: "Send feedback",
    sendFeedbackHint: "Ideas and suggestions to make Quick List better",
    reportProblem: "Report a problem",
    reportProblemHint: "Tell us what went wrong",
    appInfo: "App info",
    version: "Version",
    yourData: "Your data",
    yourDataText:
      "Your lists are stored in your account and sync to every device you sign in on. Only you can see them.",
  },

  feedback: {
    title: "Send feedback",
    kind: "Type",
    kinds: { idea: "Idea", problem: "Problem", question: "Question" },
    placeholders: {
      idea: "What would make Quick List better?",
      problem: "What happened? What did you expect to happen?",
      question: "What would you like to know?",
    },
    screenshots: "Screenshots",
    screenshotsHint: "Optional · up to 3 images",
    addScreenshot: "Add screenshot",
    removeScreenshot: "Remove screenshot",
    screenshotFailed: "Couldn't add the screenshot",
    includeInfo: "Include app and device info",
    includeInfoHint: "App version, phone model, system and language",
    privacy: "Your message is sent with your account email so we can reply.",
    send: "Send",
    sent: "Thanks for your feedback!",
    sentMessage: "Your message was sent.",
    failed: "Couldn't send feedback",
  },

  web: {
    welcomeTitle: "Quick List for the web",
    welcomeText:
      "Pick a list on the left to see it here, or press + to make a new one.",
  },

  notificationSettings: {
    title: "Notifications",
    eventReminders: "Event reminders",
    reminders: "Reminders",
    remindersSubtitle: "Notify me about my events",
    sound: "Sound",
    soundSubtitle: "Play the notification sound",
    reminderSound: "Reminder sound",
    defaultSound: "Default notification sound",
    useDefaultSound: "Use the default notification sound",
    vibrate: "Vibrate",
    vibrateSubtitle: "Vibrate when a reminder arrives",
    alertStyle: "Alert style",
    banner: "Banner",
    bannerHint: "A notification at the top of the screen",
    fullPage: "Full page",
    fullPageHint: "A full-screen alert with Snooze, like an alarm",
    fullPageNote:
      "The full page shows while Quick List is open. When it's closed you get a notification; tapping it opens the full page.",
    snoozeFor: "Snooze for",
    minutes: (n: number) => `${n} minutes`,
    minShort: (n: number) => `${n} min`,
    phoneSettings: "Phone settings",
    onTime: "Get reminders on time",
    onTimeSubtitle: 'Allow "Alarms & reminders" so reminders aren\'t late',
    openSettings: "Notification settings",
    openSettingsSubtitle: "Open Quick List in your phone's settings",
    iosVibration:
      "On iPhone, vibration follows your phone's Sounds & Haptics settings.",
  },

  password: {
    password: "Password",
    show: "Show password",
    hide: "Hide password",
    mustHave: "Password must have",
    met: "done",
    missing: "missing",
    minLength: (n: number) => `At least ${n} characters`,
    uppercase: "An uppercase letter",
    lowercase: "A lowercase letter",
    number: "A number",
    symbol: "A symbol, like ! @ # ?",
    mismatch: "The passwords don't match.",
  },

  authErrors: {
    invalidEmail: "That email address doesn't look right.",
    missingPassword: "Enter your password.",
    wrongPassword: "Wrong email or password.",
    emailInUse: "An account with this email already exists. Sign in instead.",
    weakPassword:
      "Choose a stronger password that meets every requirement listed.",
    tooManyRequests: "Too many attempts. Wait a moment and try again.",
    network: "No connection. Check your internet and try again.",
    recentLogin: "For your security, confirm it's you and try again.",
    userMismatch:
      "That's a different account from the one you're signed in with.",
    notAllowed: "Email sign-in isn't enabled for this app yet.",
  },

  verifyEmail: {
    title: "Verify your email",
    barHint: "Needed to add photos, voice messages and files.",
    explain: (email: string) =>
      `To add photos, voice messages and files, first confirm that ${email} is your email. We'll send you a link.`,
    sentTo: (email: string) =>
      `We sent a link to ${email}. Open it, then come back here. If you can't find the email, check your spam folder.`,
    send: "Send link",
    opened: "I've opened the link",
    notYet: "Not verified yet. Open the link in the email first.",
    sendAgain: "Send again",
    sendAgainIn: (seconds: number) => `Send again in ${seconds} s`,
    change: "Change email",
    changeHint:
      "We'll send a link to the new address. Your email changes when you open it, and you'll then need to sign in again.",
    newEmail: "New email address",
    changeSent: (email: string) =>
      `We sent a link to ${email}. Open it, then sign in again with that address. If you can't find the email, check your spam folder.`,
    verified: "Email verified",
    verifiedHint: "You can now add photos, voice messages and files.",
    needed: "Verify your email to upload files.",
    notVerified: "Not verified",
  },
  changePassword: {
    changed: "Password changed",
    changedMessage: "Use your new password next time.",
    failed: "Couldn't change password",
    intro: "Enter your current password, then choose a new one.",
    current: "Current password",
    new: "New password",
    confirm: "Confirm new password",
    sameAsOld: "The new password must be different from the current one.",
  },

  deleteAccount: {
    failed: "Couldn't delete account",
    confirmTitle: "Delete your account?",
    confirmMessage:
      "This can't be undone. Your lists can't be recovered afterwards.",
    willHeading: "Deleting your account will:",
    deleteAccount: (email: string | null) =>
      `Delete your account${email ? ` (${email})` : ""}`,
    eraseLists: (lists: number, items: number) =>
      `Erase ${lists} ${lists === 1 ? "list" : "lists"} with ${items} ${items === 1 ? "item" : "items"}`,
    removeGroups: (n: number) =>
      `Remove ${n} ${n === 1 ? "group" : "groups"} and your settings`,
    confirmPassword: "To delete your account, confirm your password.",
    confirmGoogle: "To delete your account, confirm your Google account.",
    withGoogle: "Confirm with Google and delete",
  },

  profile: {
    title: "Profile",
    nameFailed: "Couldn't change your name",
    removePhoto: "Remove profile photo?",
    photoFailed: "Couldn't update photo",
    changePhoto: "Change profile photo",
    name: "Name",
    notSet: "Not set",
    onlyYou:
      "Your name and photo are only shown to you, on this page and in Settings.",
    email: "Email",
    enterName: "Enter your name",
    yourName: "Your name",
  },
};

/** The shape every language file must match. */
type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => string
    ? (...args: A) => string
    : T extends readonly (infer U)[]
      ? Widen<U>[]
      : { [K in keyof T]: Widen<T[K]> };

export type Strings = Widen<typeof en>;
