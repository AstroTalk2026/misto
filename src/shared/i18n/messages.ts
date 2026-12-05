"use client";
/** Misto 全局多语言字典（中文 / English / 日本語），配合 localeAtom 实时切换全站核心界面文案。 */
import { useAtomValue } from "jotai";
import { localeAtom, type LocaleCode } from "@/shared/state/appAtoms";

export interface MistoMessages {
  brand: string;
  nav: {
    brief: string;
    channel: string;
    forum: string;
    voice: string;
    invite: string;
    manage: string;
    dmAria: string;
    contactsAria: string;
    notificationsAria: string;
    login: string;
    restoring: string;
    cosmosListTitle: string;
  };
  brief: {
    inviteFriends: string;
    voiceChannel: string;
    voiceHint: string;
    enterVoice: string;
    forumTitle: string;
    postsCount: (n: number) => string;
    noPosts: string;
    noPostsHint: string;
    enterForum: string;
    channelsTitle: string;
    enterChannel: string;
    dmTitle: string;
    unreadCount: (n: number) => string;
    openDm: string;
  };
  channel: {
    filterPlaceholder: string;
    manageChannelsTitle: string;
    search: string;
    aiSummary: string;
    chatToPost: string;
    posts: string;
    members: string;
    safetyLabel: string;
    safetyText: string;
    loadOlder: string;
    loadingOlder: string;
    allHistoryLoaded: string;
    send: string;
    sendPlaceholder: (name: string) => string;
    reply: string;
    translate: string;
    hideTranslation: string;
    copy: string;
    recall: string;
    report: string;
    toPost: string;
    onlineMembers: (n: number) => string;
    channelPosts: (n: number) => string;
    goToForum: string;
    noChannelPosts: string;
    publishFirstPost: string;
    allPostsLink: (n: number) => string;
    inCallBadge: string;
    readonlyHint: string;
    noChannelHint: string;
  };
  forum: {
    title: string;
    managePosts: string;
    publishPost: string;
    allPostChannels: string;
    filterAll: string;
    filterEssence: string;
    filterPending: (n: number) => string;
    backToChannel: string;
    backToList: string;
    approve: string;
    revokeApprove: string;
    pin: string;
    unpin: string;
    feature: string;
    unfeature: string;
    lock: string;
    unlock: string;
    delete: string;
    report: string;
    like: string;
    liked: string;
    bookmark: string;
    bookmarked: string;
    commentsCount: (n: number) => string;
    discussionTitle: (n: number) => string;
    noComments: string;
    replyPlaceholder: string;
    submitReply: string;
    lockedNotice: string;
    approvedBadge: string;
    pendingBadge: string;
    pinnedBadge: string;
    essenceBadge: string;
  };
  voice: {
    connected: string;
    roomTitle: string;
    inRoomCount: (n: number) => string;
    enterRoom: string;
    entering: string;
    switchRoom: string;
    micOn: string;
    openMic: string;
    leaveRoom: string;
    speaking: string;
    muted: string;
    emptyRoom: string;
    emptyRoomHint: string;
    muteUser: string;
    resumeAudio: string;
    returnToRoom: string;
    floatingHint: string;
  };
  drawer: {
    messages: string;
    contacts: string;
    notifications: string;
    settings: string;
    searchFriendsPlaceholder: string;
    noConversations: string;
    sendDmPlaceholder: (name: string) => string;
    loadOlderDm: string;
    loading: string;
    antiFraud: string;
    pinnedBadge: string;
    addFriend: string;
    friendRequests: (n: number) => string;
    myFriends: (n: number) => string;
    online: string;
    offline: string;
    chatBtn: string;
    editRemarkTitle: string;
    editRemarkPlaceholder: string;
    deleteFriendTitle: string;
    deleteFriendConfirm: (name: string) => string;
    cancel: string;
    save: string;
    confirmDelete: string;
    noNotifications: string;
    noNotificationsHint: string;
    joinApprovals: string;
    ignore: string;
    approve: string;
    editProfile: string;
    appearanceAndLang: string;
    themeMode: string;
    light: string;
    dark: string;
    language: string;
    notifSection: string;
    mentionPush: string;
    soundEnabled: string;
    dndMode: string;
    previewSound: string;
    accountSecurity: string;
    blacklist: string;
    legal: string;
    logout: string;
    deactivate: string;
  };
}

const MESSAGES: Record<LocaleCode, MistoMessages> = {
  zh: {
    brand: "雾语社",
    nav: {
      brief: "简报",
      channel: "频道",
      forum: "干货",
      voice: "语音房",
      invite: "邀请",
      manage: "管理",
      dmAria: "1 对 1 私聊",
      contactsAria: "联系人",
      notificationsAria: "通知",
      login: "登录",
      restoring: "恢复中…",
      cosmosListTitle: "查看我的社群列表",
    },
    brief: {
      inviteFriends: "邀请好友",
      voiceChannel: "语音频道",
      voiceHint: "点击进入语音房间，支持实时上麦与旁听。",
      enterVoice: "进入语音房",
      forumTitle: "干货区",
      postsCount: (n) => `${n} 篇帖子`,
      noPosts: "还没有干货帖",
      noPostsHint: "去干货区发布第一篇结构化分享帖吧。",
      enterForum: "进入干货区",
      channelsTitle: "活跃频道",
      enterChannel: "进入频道",
      dmTitle: "1 对 1 私聊",
      unreadCount: (n) => (n > 0 ? `${n} 条未读` : "全部已读"),
      openDm: "打开私聊",
    },
    channel: {
      filterPlaceholder: "筛选频道…",
      manageChannelsTitle: "频道与分组管理",
      search: "搜索",
      aiSummary: "AI 总结",
      chatToPost: "聊天转干货",
      posts: "帖子",
      members: "成员",
      safetyLabel: "安全提醒",
      safetyText: "文明交流，谨防站外转账与诈骗引流；发现违规可悬停消息一键举报",
      loadOlder: "加载更早历史消息",
      loadingOlder: "正在加载更早历史消息…",
      allHistoryLoaded: "已加载全部历史消息",
      send: "发送",
      sendPlaceholder: (name) => `发消息到 #${name}…`,
      reply: "回复",
      translate: "翻译",
      hideTranslation: "收起译文",
      copy: "复制",
      recall: "撤回",
      report: "举报",
      toPost: "转干货",
      onlineMembers: (n) => `在线成员 · ${n}`,
      channelPosts: (n) => `本频道帖子 · ${n}`,
      goToForum: "去干货页",
      noChannelPosts: "本频道还没有发布帖子",
      publishFirstPost: "前往发布第一篇",
      allPostsLink: (n) => `全部 ${n} 篇`,
      inCallBadge: "通话中",
      readonlyHint: "当前频道设为「仅管理员发言」",
      noChannelHint: "当前宇宙暂无可用频道，管理员可在顶栏「管理」中新建频道",
    },
    forum: {
      title: "干货帖",
      managePosts: "管理帖子",
      publishPost: "发布帖子",
      allPostChannels: "全部帖子频道",
      filterAll: "全部",
      filterEssence: "精华",
      filterPending: (n) => (n > 0 ? `待审核 (${n})` : "待审核"),
      backToChannel: "返回频道",
      backToList: "返回干货列表",
      approve: "通过审核",
      revokeApprove: "撤销过审",
      pin: "置顶",
      unpin: "取消置顶",
      feature: "设为精华",
      unfeature: "取消精华",
      lock: "锁定评论",
      unlock: "解除锁评",
      delete: "删除",
      report: "举报此帖",
      like: "赞同",
      liked: "已赞同",
      bookmark: "收藏",
      bookmarked: "已收藏",
      commentsCount: (n) => `${n} 条评论`,
      discussionTitle: (n) => `讨论与补充（${n}）`,
      noComments: "还没有评论，来补充你的想法吧。",
      replyPlaceholder: "写下你的补充或提问…",
      submitReply: "发表评论",
      lockedNotice: "管理员已锁定本帖评论，当前仅支持浏览与收藏。",
      approvedBadge: "已过审",
      pendingBadge: "待审核",
      pinnedBadge: "置顶",
      essenceBadge: "精华",
    },
    voice: {
      connected: "已连接语音房",
      roomTitle: "语音交流房",
      inRoomCount: (n) => `${n} 人在房`,
      enterRoom: "进入语音房",
      entering: "正在进入…",
      switchRoom: "切换到此语音房",
      micOn: "麦克风：发言中",
      openMic: "开麦发言",
      leaveRoom: "退出房间",
      speaking: "发言中",
      muted: "已静音",
      emptyRoom: "当前房间还没有人在房",
      emptyRoomHint: "点击右上角「进入语音房」加入旁听或开麦发言。",
      muteUser: "闭麦",
      resumeAudio: "恢复声音",
      returnToRoom: "回到该房间",
      floatingHint: "切换其他页面时会自动收起为左下角悬浮窗，不会断开通话",
    },
    drawer: {
      messages: "私聊",
      contacts: "联系人",
      notifications: "通知",
      settings: "设置",
      searchFriendsPlaceholder: "搜索好友或最近消息…",
      noConversations: "暂无私聊会话",
      sendDmPlaceholder: (name) => `发消息给 ${name}…`,
      loadOlderDm: "加载更早消息",
      loading: "加载中…",
      antiFraud: "安全提示：请勿向对方转账、汇款或泄露验证码。",
      pinnedBadge: "置顶",
      addFriend: "添加好友",
      friendRequests: (n) => `好友申请（${n}）`,
      myFriends: (n) => `我的好友（${n}）`,
      online: "在线",
      offline: "离线",
      chatBtn: "私聊",
      editRemarkTitle: "修改好友备注",
      editRemarkPlaceholder: "输入备注名（留空将恢复默认昵称）",
      deleteFriendTitle: "删除好友",
      deleteFriendConfirm: (name) => `确认要删除好友「${name}」吗？删除后将不再显示在联系人列表中。`,
      cancel: "取消",
      save: "保存",
      confirmDelete: "确认删除",
      noNotifications: "暂无新通知",
      noNotificationsHint: "有新的 @提及、帖子回复或入宇申请时会实时出现在这里",
      joinApprovals: "宇宙入宇审批",
      ignore: "忽略",
      approve: "通过",
      editProfile: "编辑资料",
      appearanceAndLang: "外观与语言",
      themeMode: "主题模式",
      light: "浅色",
      dark: "深色",
      language: "界面语言",
      notifSection: "通知与提示音",
      mentionPush: "@提及与私聊提醒",
      soundEnabled: "新消息提示音",
      dndMode: "免打扰模式",
      previewSound: "试听",
      accountSecurity: "账号与安全",
      blacklist: "黑名单管理",
      legal: "用户协议与隐私政策",
      logout: "退出登录",
      deactivate: "注销账号",
    },
  },
  en: {
    brand: "Misto",
    nav: {
      brief: "Brief",
      channel: "Channels",
      forum: "Posts",
      voice: "Voice",
      invite: "Invite",
      manage: "Manage",
      dmAria: "Direct Messages",
      contactsAria: "Contacts",
      notificationsAria: "Notifications",
      login: "Sign in",
      restoring: "Restoring…",
      cosmosListTitle: "View my communities",
    },
    brief: {
      inviteFriends: "Invite Friends",
      voiceChannel: "Voice Channel",
      voiceHint: "Join the live voice room to listen or speak in real time.",
      enterVoice: "Join Voice",
      forumTitle: "Posts",
      postsCount: (n) => `${n} posts`,
      noPosts: "No posts yet",
      noPostsHint: "Share the first structured guide or discussion.",
      enterForum: "Open Posts",
      channelsTitle: "Active Channels",
      enterChannel: "Open Channel",
      dmTitle: "Direct Messages",
      unreadCount: (n) => (n > 0 ? `${n} unread` : "All caught up"),
      openDm: "Open DMs",
    },
    channel: {
      filterPlaceholder: "Filter channels…",
      manageChannelsTitle: "Manage channels & groups",
      search: "Search",
      aiSummary: "AI Summary",
      chatToPost: "Draft Post",
      posts: "Posts",
      members: "Members",
      safetyLabel: "Safety Tip",
      safetyText: "Stay respectful and beware of off-platform scams. Hover any message to report.",
      loadOlder: "Load earlier messages",
      loadingOlder: "Loading earlier messages…",
      allHistoryLoaded: "All history loaded",
      send: "Send",
      sendPlaceholder: (name) => `Message #${name}…`,
      reply: "Reply",
      translate: "Translate",
      hideTranslation: "Hide translation",
      copy: "Copy",
      recall: "Recall",
      report: "Report",
      toPost: "To Post",
      onlineMembers: (n) => `Members · ${n}`,
      channelPosts: (n) => `Channel Posts · ${n}`,
      goToForum: "View all",
      noChannelPosts: "No posts in this channel yet",
      publishFirstPost: "Publish first post",
      allPostsLink: (n) => `All ${n}`,
      inCallBadge: "Live",
      readonlyHint: "Only admins can send messages in this channel",
      noChannelHint: "No channels available yet. Admins can create one in Manage.",
    },
    forum: {
      title: "Posts",
      managePosts: "Manage",
      publishPost: "New Post",
      allPostChannels: "All Post Channels",
      filterAll: "All",
      filterEssence: "Featured",
      filterPending: (n) => (n > 0 ? `Pending (${n})` : "Pending"),
      backToChannel: "Back to Channel",
      backToList: "Back to Posts",
      approve: "Approve",
      revokeApprove: "Revoke",
      pin: "Pin",
      unpin: "Unpin",
      feature: "Feature",
      unfeature: "Unfeature",
      lock: "Lock",
      unlock: "Unlock",
      delete: "Delete",
      report: "Report",
      like: "Like",
      liked: "Liked",
      bookmark: "Save",
      bookmarked: "Saved",
      commentsCount: (n) => `${n} comments`,
      discussionTitle: (n) => `Comments (${n})`,
      noComments: "No comments yet. Share your thoughts below.",
      replyPlaceholder: "Write a comment…",
      submitReply: "Comment",
      lockedNotice: "Comments are locked by an administrator.",
      approvedBadge: "Approved",
      pendingBadge: "Pending",
      pinnedBadge: "Pinned",
      essenceBadge: "Featured",
    },
    voice: {
      connected: "Connected",
      roomTitle: "Voice Room",
      inRoomCount: (n) => `${n} online`,
      enterRoom: "Join Voice",
      entering: "Joining…",
      switchRoom: "Switch Room",
      micOn: "Mic: Live",
      openMic: "Unmute",
      leaveRoom: "Leave",
      speaking: "Speaking",
      muted: "Muted",
      emptyRoom: "No one is in this voice room yet",
      emptyRoomHint: "Click Join Voice above to listen or speak.",
      muteUser: "Mute",
      resumeAudio: "Enable Audio",
      returnToRoom: "Return",
      floatingHint: "Switching tabs minimizes the call into a floating dock without disconnecting.",
    },
    drawer: {
      messages: "Messages",
      contacts: "Contacts",
      notifications: "Alerts",
      settings: "Settings",
      searchFriendsPlaceholder: "Search friends or messages…",
      noConversations: "No direct messages yet",
      sendDmPlaceholder: (name) => `Message ${name}…`,
      loadOlderDm: "Load earlier messages",
      loading: "Loading…",
      antiFraud: "Safety tip: Never transfer money or share verification codes.",
      pinnedBadge: "Pinned",
      addFriend: "Add Friend",
      friendRequests: (n) => `Friend Requests (${n})`,
      myFriends: (n) => `Friends (${n})`,
      online: "Online",
      offline: "Offline",
      chatBtn: "Chat",
      editRemarkTitle: "Edit Friend Alias",
      editRemarkPlaceholder: "Enter alias (leave empty to reset)",
      deleteFriendTitle: "Remove Friend",
      deleteFriendConfirm: (name) => `Remove "${name}" from your contacts?`,
      cancel: "Cancel",
      save: "Save",
      confirmDelete: "Remove",
      noNotifications: "No new notifications",
      noNotificationsHint: "Mentions, post replies, and join requests will appear here.",
      joinApprovals: "Join Requests",
      ignore: "Decline",
      approve: "Approve",
      editProfile: "Edit Profile",
      appearanceAndLang: "Appearance & Language",
      themeMode: "Theme",
      light: "Light",
      dark: "Dark",
      language: "Language",
      notifSection: "Notifications & Sound",
      mentionPush: "Mentions & DM alerts",
      soundEnabled: "Message sound",
      dndMode: "Do Not Disturb",
      previewSound: "Test",
      accountSecurity: "Account & Security",
      blacklist: "Blocked Users",
      legal: "Terms & Privacy",
      logout: "Sign Out",
      deactivate: "Delete Account",
    },
  },
  ja: {
    brand: "Misto",
    nav: {
      brief: "ダイジェスト",
      channel: "チャンネル",
      forum: "ナレッジ",
      voice: "音声",
      invite: "招待",
      manage: "管理",
      dmAria: "ダイレクトメッセージ",
      contactsAria: "連絡先",
      notificationsAria: "通知",
      login: "ログイン",
      restoring: "復元中…",
      cosmosListTitle: "コミュニティ一覧",
    },
    brief: {
      inviteFriends: "友達を招待",
      voiceChannel: "音声チャンネル",
      voiceHint: "クリックしてリアルタイム音声ルームに参加できます。",
      enterVoice: "参加する",
      forumTitle: "ナレッジ",
      postsCount: (n) => `${n} 件の投稿`,
      noPosts: "投稿はまだありません",
      noPostsHint: "最初のナレッジ投稿を作成しましょう。",
      enterForum: "ナレッジへ",
      channelsTitle: "チャンネル",
      enterChannel: "チャンネルへ",
      dmTitle: "ダイレクトメッセージ",
      unreadCount: (n) => (n > 0 ? `未読 ${n} 件` : "未読なし"),
      openDm: "DM を開く",
    },
    channel: {
      filterPlaceholder: "チャンネルを検索…",
      manageChannelsTitle: "チャンネルとグループ管理",
      search: "検索",
      aiSummary: "AI 要約",
      chatToPost: "投稿下書き",
      posts: "投稿",
      members: "メンバー",
      safetyLabel: "安全のヒント",
      safetyText: "礼儀正しく交流し、外部送金や詐欺にご注意ください。",
      loadOlder: "以前のメッセージを読み込む",
      loadingOlder: "読み込み中…",
      allHistoryLoaded: "すべての履歴を読み込みました",
      send: "送信",
      sendPlaceholder: (name) => `#${name} へメッセージ…`,
      reply: "返信",
      translate: "翻訳",
      hideTranslation: "翻訳を隠す",
      copy: "コピー",
      recall: "取り消し",
      report: "通報",
      toPost: "投稿化",
      onlineMembers: (n) => `メンバー · ${n}`,
      channelPosts: (n) => `このチャンネルの投稿 · ${n}`,
      goToForum: "一覧へ",
      noChannelPosts: "このチャンネルには投稿がありません",
      publishFirstPost: "最初の投稿を作成",
      allPostsLink: (n) => `全 ${n} 件`,
      inCallBadge: "通話中",
      readonlyHint: "管理者のみ発言できるチャンネルです",
      noChannelHint: "利用可能なチャンネルがありません。",
    },
    forum: {
      title: "ナレッジ投稿",
      managePosts: "投稿管理",
      publishPost: "新規投稿",
      allPostChannels: "すべての投稿チャンネル",
      filterAll: "すべて",
      filterEssence: "注目",
      filterPending: (n) => (n > 0 ? `承認待ち (${n})` : "承認待ち"),
      backToChannel: "チャンネルに戻る",
      backToList: "一覧に戻る",
      approve: "承認する",
      revokeApprove: "承認取消",
      pin: "ピン留め",
      unpin: "ピン解除",
      feature: "注目に設定",
      unfeature: "注目解除",
      lock: "コメント制限",
      unlock: "制限解除",
      delete: "削除",
      report: "通報",
      like: "いいね",
      liked: "いいね済",
      bookmark: "保存",
      bookmarked: "保存済",
      commentsCount: (n) => `${n} 件のコメント`,
      discussionTitle: (n) => `コメント（${n}）`,
      noComments: "コメントはまだありません。",
      replyPlaceholder: "コメントを入力…",
      submitReply: "送信",
      lockedNotice: "管理者によりコメントが制限されています。",
      approvedBadge: "承認済",
      pendingBadge: "承認待ち",
      pinnedBadge: "固定",
      essenceBadge: "注目",
    },
    voice: {
      connected: "接続中",
      roomTitle: "音声ルーム",
      inRoomCount: (n) => `${n} 人参加中`,
      enterRoom: "参加する",
      entering: "参加中…",
      switchRoom: "このルームへ切替",
      micOn: "マイク：発言中",
      openMic: "マイクON",
      leaveRoom: "退出",
      speaking: "発言中",
      muted: "ミュート",
      emptyRoom: "現在参加者はいません",
      emptyRoomHint: "右上の「参加する」から音声ルームに入れます。",
      muteUser: "ミュート",
      resumeAudio: "音声を再生",
      returnToRoom: "ルームへ戻る",
      floatingHint: "別ページに移動しても左下フローティングバーで通話が維持されます。",
    },
    drawer: {
      messages: "メッセージ",
      contacts: "連絡先",
      notifications: "通知",
      settings: "設定",
      searchFriendsPlaceholder: "友達やメッセージを検索…",
      noConversations: "メッセージはまだありません",
      sendDmPlaceholder: (name) => `${name} にメッセージ…`,
      loadOlderDm: "以前のメッセージを読み込む",
      loading: "読み込み中…",
      antiFraud: "注意：送金や認証コードの共有は絶対に行わないでください。",
      pinnedBadge: "固定",
      addFriend: "友達追加",
      friendRequests: (n) => `友達申請（${n}）`,
      myFriends: (n) => `友達（${n}）`,
      online: "オンライン",
      offline: "オフライン",
      chatBtn: "チャット",
      editRemarkTitle: "メモを編集",
      editRemarkPlaceholder: "表示メモを入力（空欄でリセット）",
      deleteFriendTitle: "友達を削除",
      deleteFriendConfirm: (name) => `「${name}」を連絡先から削除しますか？`,
      cancel: "キャンセル",
      save: "保存",
      confirmDelete: "削除する",
      noNotifications: "新しい通知はありません",
      noNotificationsHint: "メンションや参加申請がここに届きます。",
      joinApprovals: "参加承認",
      ignore: "拒否",
      approve: "承認",
      editProfile: "プロフィール編集",
      appearanceAndLang: "外観と言語",
      themeMode: "テーマ",
      light: "ライト",
      dark: "ダーク",
      language: "表示言語",
      notifSection: "通知とサウンド",
      mentionPush: "メンションと DM 通知",
      soundEnabled: "通知音",
      dndMode: "おやすみモード",
      previewSound: "試聴",
      accountSecurity: "アカウントとセキュリティ",
      blacklist: "ブロック一覧",
      legal: "利用規約とプライバシー",
      logout: "ログアウト",
      deactivate: "アカウント削除",
    },
  },
};

export function useMistoT(): MistoMessages {
  const locale = useAtomValue(localeAtom);
  return MESSAGES[locale] ?? MESSAGES.zh;
}
