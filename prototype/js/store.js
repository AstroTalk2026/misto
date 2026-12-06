// Misto · 奇点俱乐部 领域状态、模拟数据与权限判断
const PERMS = [
      { code: 'manage_channels', label: '管理频道与分组', desc: '新建/编辑频道、非空分组保护与私有频道授权' },
      { code: 'manage_posts', label: '管理干货帖子', desc: '置顶、设为精华、锁定评论与删除帖子' },
      { code: 'manage_roles', label: '管理角色与成员', desc: '新建自定义角色并调整成员身份' },
      { code: 'approve_join', label: '审批入宇宙申请', desc: '同意或拒绝新成员加入请求' },
      { code: 'post_in_readonly', label: '公告频道发言', desc: '允许在只读公告频道发言' }
    ];

    let roles = [
      { code: 'owner', name: '社群主', priority: 100, locked: true, perms: PERMS.map(p => p.code) },
      { code: 'admin', name: '社群管理员', priority: 80, locked: false, perms: ['manage_channels','manage_posts','approve_join','post_in_readonly'] },
      { code: 'creator', name: '特邀创作者', priority: 50, locked: false, perms: ['manage_posts'] },
      { code: 'member', name: '普通成员', priority: 10, locked: false, perms: [] }
    ];

    let members = [
      { id: 'u_lin', name: '林远', av: '林', color: '#5B5BF0', roleCode: 'owner' },
      { id: 'u_su', name: '苏晴', av: '苏', color: '#FB7185', roleCode: 'admin' },
      { id: 'u_kenji', name: 'Kenji Sato', av: 'K', color: '#F59E0B', roleCode: 'creator' },
      { id: 'u_zhe', name: '阿哲', av: '哲', color: '#0EA5E9', roleCode: 'member' }
    ];

    let groups = [
      { id: 'g1', name: '交流频道' },
      { id: 'g2', name: '核心创作者专区' },
      { id: 'g3', name: '待整理空分组' }
    ];

    let channels = [
      { id: 'ch1', groupId: 'g1', name: '官方公告', isPrivate: false, speakMode: 'admin_only', access: [] },
      { id: 'ch2', groupId: 'g1', name: '拉片与剧本交流', isPrivate: false, speakMode: 'all', access: [] },
      { id: 'ch3', groupId: 'g1', name: '工具实操心得', isPrivate: false, speakMode: 'all', access: [] },
      { id: 'ch4', groupId: 'g2', name: '头部编剧私享会', isPrivate: true, speakMode: 'all', access: [{ type: 'role', id: 'admin' }, { type: 'role', id: 'creator' }] }
    ];

    const COSMOS_META = {
      drama: { name: '短剧创作者干货社', vis: '公开', headline: '早安，林远。短剧创作者干货社今天有 3 条值得看的干货。', voice: '拉片复盘：近期爆款出海短剧前 3 集卡点拆解', cards: [
        { tag: '干货精选', meta: '置顶 · 精华', title: '爆款短剧前 3 集黄金卡点 5 个实操模板', desc: '苏晴拆解 12 部头部微短剧，总结开场 3 秒冲突与集尾钩子公式。', act: "setTab('forum')", cta: '看 30 秒精华 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg>' },
        { tag: '频道热议', meta: '41 条讨论', title: '外部视频工具人物一致性大家怎么稳住？', desc: '群友汇总 4 套低成本三视图锚点与提示词控脸心得。', act: "setTab('channel')", cta: '进频道看 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg>' },
        { tag: '1 对 1 私聊', meta: '2 条未读', title: 'Kenji 想约你聊出海短剧日文剧本改编', desc: '“看到了你的拆解帖，想聊聊下周出海剧的节奏本地化。”', act: "openDrawer('messages')", cta: '去回复 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg>' }
      ]},
      game: { name: '独立游戏开黑社', vis: '公开', headline: '早安，林远。独立游戏开黑社今晚有 2 场开黑语音房。', voice: '今晚 21:00 联机开黑房 · 缺 1 个辅助', cards: [
        { tag: '攻略干货', meta: '45 赞', title: '新手零氪开荒 30 分钟速通路线图', desc: '整理全部隐藏宝箱点位和前期必点天赋。', act: "setTab('forum')", cta: '看攻略 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg>' },
        { tag: '组队大厅', meta: '18 条', title: '周末固定队招募：休闲不压力', desc: '已有 3 位老哥报名，周六晚 8 点语音房集合。', act: "setTab('channel')", cta: '去报名 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg>' },
        { tag: '1 对 1 私聊', meta: '2 条未读', title: '查看好友私聊消息', desc: '点击右上角抽屉随时查看 1 对 1 对话。', act: "openDrawer('messages')", cta: '打开私聊 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg>' }
      ]},
      buddy: { name: '周末城市搭子小宇宙', vis: '私密', headline: '早安，林远。你们 6 人周末搭子小宇宙有新动态。', voice: '周五晚 10 分钟语音碰头：定一下周六露营物资', cards: [
        { tag: '周末去哪儿', meta: '14 条', title: '周六安吉山谷露营已确定 5 人成行', desc: '阿哲带天幕和咖啡壶，苏晴带投影，还差一辆顺风车。', act: "setTab('channel')", cta: '进频道 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg>' },
        { tag: '攻略沉淀', meta: '6 赞', title: '江浙沪 4 个安静不扎堆的过夜露营地实测', desc: '附带停车费、水源与夜间温度记录。', act: "setTab('forum')", cta: '看攻略 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg>' },
        { tag: '私密邀请', meta: '6 人', title: '拉新搭子进来？发一条邀请链接即可', desc: '私密宇宙取代微信群，干净无红点打扰。', act: "showToast('已复制私密邀请链接')", cta: '复制链接 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg>' }
      ]}
    };

    let channelMessages = [
      { id: 'm1', author: '苏晴', avatar: '苏', color: '#FB7185', role: '管理员', time: '09:42', text: '我刚把本周最火的 5 部短剧前 3 集节奏拆完发到「干货」区了，大家可以直接点 AI 精华卡看结论。', quote: null, translation: null },
      { id: 'm2', author: 'Kenji Sato', avatar: 'K', color: '#F59E0B', role: '特邀创作者', time: '09:48', text: '海外向けショートドラマの冒頭3秒のフック、とても参考になりました！今夜の音声ルームにも参加します。', quote: null, translation: '出海短剧前 3 秒的钩子拆解非常有参考价值！今晚的语音房我也会参加。' },
      { id: 'm3', author: '阿哲', avatar: '哲', color: '#0EA5E9', role: '成员', time: '09:55', text: '另外把角色三视图先沉淀在干货帖子里，大家做漫剧真的省一半返工时间。', quote: '苏晴：我刚把本周最火的 5 部短剧前 3 集节奏拆完发到「干货」区了…', translation: null }
    ];

    let posts = [
      { id: 'p1', tag: '拉片拆解', author: '苏晴', time: '2 小时前', pinned: true, essence: true, locked: false, likes: 28, title: '爆款短剧前 3 集黄金卡点 5 个实操模板', aiSummary: '0–3 秒抛高冲突结果 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg> 15 秒情绪反转 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg> 集尾用强台词悬念收口。', body: '很多新人写短剧习惯花 1 分钟介绍背景，在竖屏信息流里完播率直接掉一半。本周拆解 12 部跑量过百万的短剧，最稳的 5 个模板都在这里…', comments: [{ id: 'c1', author: 'Kenji Sato', time: '1 小时前', text: '北美和日本市场的短剧前 5 秒节奏几乎完全通用！' }] },
      { id: 'p2', tag: '工具实操', author: '阿哲', time: '昨天', pinned: false, essence: true, locked: false, likes: 34, title: '稳住 AI 漫剧人物一致性的 4 个实操习惯', aiSummary: '固定高辨识色服装 + 统一角色三视图锚点 + 三段式 Prompt 复用。', body: '虽然我们在奇点俱乐部只聊干货不做视频生成，但外部用各家工具时最头疼换脸，分享实测最稳的 4 个习惯…', comments: [] },
      { id: 'p3', tag: '避坑指南', author: 'Kenji Sato', time: '2 天前', pinned: false, essence: false, locked: true, likes: 19, title: '出海微短剧字幕与过审红线清单', aiSummary: '英文字幕单行不超 32 字符；日语敬语层级与角色身份严格匹配。', body: '本帖已归档并锁定评论，作为常驻参考清单。', comments: [] }
    ];

    let dmPeers = [
      { id: 'kenji', name: 'Kenji Sato', avatar: 'K', color: '#F59E0B', online: true, unread: 2, pinned: true, preview: '海外向け台本の件、少し相談できますか？', time: '09:50', msgs: [{ from: 'peer', text: '海外向け台本の件、少し相談できますか？', trans: '关于出海剧本的事，方便稍微请教一下吗？', time: '09:50' }] },
      { id: 'suqing', name: '苏晴', avatar: '苏', color: '#FB7185', online: true, unread: 0, pinned: false, preview: '今晚语音复盘的大纲我先发你一份', time: '昨天', msgs: [{ from: 'peer', text: '今晚语音复盘的大纲我先发你一份，看看要不要加个互动环节。', trans: null, time: '昨天' }] }
    ];

    let state = {
      stage: 'active', mode: 'light', persona: 'owner', tab: 'channel', cosmos: 'drama',
      activeChannelId: 'ch2', collapsedGroups: {}, replyTarget: null, forumFilter: '全部', activePostId: null,
      onSeat: false, micOn: true, drawer: null, drawerExpanded: false, activeDm: null,
      aiOpen: false, manageOpen: false, manageTab: 'channels', editChId: 'ch4', editRoleCode: 'admin', grantKind: 'role', newVis: '私密'
    };

    const myRole = () => roles.find(r => r.code === state.persona) || roles[3];
    const hasPerm = c => myRole().perms.includes(c);
    const canSeeCh = ch => {
      if (!ch.isPrivate || state.persona === 'owner') return true;
      const uid = state.persona === 'admin' ? 'u_su' : 'u_zhe';
      return ch.access.some(a => (a.type === 'role' && a.id === state.persona) || (a.type === 'user' && a.id === uid));
    };
