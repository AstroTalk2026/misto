// Misto · 奇点俱乐部 视图渲染与二三级弹窗交互
function render() {
      document.getElementById('app').dataset.mode = state.mode;
      document.getElementById('topModeBtn').textContent = state.mode === 'dark' ? '🌙 深色' : '☀️ 浅色';

      document.querySelectorAll('.st-btn').forEach(b => {
        const a = b.dataset.stageBtn === state.stage;
        b.style.background = a ? 'var(--primary)' : 'transparent';
        b.style.color = a ? 'var(--primary-foreground)' : 'var(--foreground)';
      });
      document.querySelectorAll('.p-btn').forEach(b => {
        const a = b.dataset.p === state.persona;
        b.style.background = a ? 'var(--primary)' : 'transparent';
        b.style.color = a ? 'var(--primary-foreground)' : 'var(--foreground)';
      });

      const pm = { owner: ['林','林远 · 社群主'], admin: ['苏','苏晴 · 管理员'], member: ['哲','阿哲 · 普通成员'] }[state.persona];
      document.getElementById('meAv').textContent = pm[0];
      document.getElementById('meLabel').textContent = pm[1];
      document.getElementById('sheetRoleHint').textContent = `当前身份：${pm[1]}`;

      const canManageAny = ['manage_channels','manage_posts','manage_roles','approve_join'].some(hasPerm);
      document.getElementById('manageEntryBtn').classList.toggle('hidden', !canManageAny);
      document.getElementById('forumManageBtn').classList.toggle('hidden', !hasPerm('manage_posts'));
      document.getElementById('voiceSyncBtn')?.classList.toggle('hidden', !hasPerm('manage_posts'));

      const isAuth = state.stage === 'auth';
      const isInvite = state.stage === 'invite';
      const isCold = state.stage === 'cold';
      document.getElementById('appHeader').classList.toggle('hidden', isInvite || isAuth);
      document.getElementById('view-auth').classList.toggle('hidden', !isAuth);
      document.getElementById('view-invite').classList.toggle('hidden', !isInvite);
      document.getElementById('view-cold').classList.toggle('hidden', !isCold);
      document.getElementById('view-quiet').classList.toggle('hidden', state.stage !== 'quiet');
      document.getElementById('view-active').classList.toggle('hidden', state.stage !== 'active');
      document.getElementById('leaveCosmosWrap')?.classList.toggle('hidden', state.persona === 'owner');
      const bc = document.getElementById('blockCountLabel');
      if (bc) bc.textContent = `${blockedUsers.length} 人`;
      const ts = document.getElementById('drawerThemeSwitch');
      const td = document.getElementById('drawerThemeDot');
      if (ts && td) {
        ts.style.background = state.mode === 'dark' ? 'var(--e-accent)' : 'rgba(128,136,160,0.32)';
        td.style.left = state.mode === 'dark' ? '18px' : '2px';
      }

      document.getElementById('cosmosSelectorWrap').classList.toggle('hidden', isCold);
      document.getElementById('coldHeaderTag').classList.toggle('hidden', !isCold);
      document.getElementById('coldHeaderTag').classList.toggle('flex', isCold);
      document.getElementById('centerNav').classList.toggle('hidden', isCold);

      // Cosmos Meta
      const cm = COSMOS_META[state.cosmos];
      document.getElementById('curCosmosName').textContent = cm.name;
      document.getElementById('curCosmosVis').textContent = cm.vis;
      document.getElementById('manageCosmosTitle').textContent = cm.name;
      document.getElementById('briefHeadline').textContent = cm.headline;
      document.getElementById('briefVoiceTitle').textContent = cm.voice;
      document.getElementById('voiceRoomTitle').textContent = cm.voice;
      document.getElementById('briefCards').innerHTML = cm.cards.map(c => `
        <article onclick="${c.act}" class="e-card p-5 cursor-pointer transition hover:-translate-y-0.5 flex flex-col justify-between gap-3">
          <div class="space-y-2">
            <div class="flex justify-between text-xs" style="color: var(--e-muted);"><span class="font-medium" style="color: var(--e-accent);">${c.tag}</span><span>${c.meta}</span></div>
            <h3 class="font-semibold text-[15px] leading-snug">${c.title}</h3>
            <p class="text-xs leading-relaxed" style="color: var(--e-ink2);">${c.desc}</p>
          </div>
          <div class="text-xs pt-2 border-t flex justify-between" style="border-color: var(--e-border); color: var(--e-muted);"><span>刚刚</span><span style="color: var(--e-accent);">${c.cta}</span></div>
        </article>
      `).join('');

      ['brief','channel','forum','voice'].forEach(t => document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== state.tab));
      document.querySelectorAll('.nav-pill').forEach(btn => {
        const a = btn.dataset.tab === state.tab;
        btn.classList.toggle('e-pill-active', a);
        btn.style.color = a ? 'var(--e-ink)' : 'var(--e-muted)';
      });

      renderChannelView();
      renderForumView();
      renderVoiceSpeakers();
      renderDrawer();
      renderManageSheet();
    }

    function renderChannelView() {
      const q = (document.getElementById('chSearchInput')?.value || '').trim().toLowerCase();
      // Strictly hide unauthorized private channels from regular members
      const visibleChannels = channels.filter(c => canSeeCh(c));
      if (!visibleChannels.some(c => c.id === state.activeChannelId)) {
        state.activeChannelId = visibleChannels[0]?.id || null;
      }
      document.getElementById('channelDirList').innerHTML = groups.map(g => {
        const list = visibleChannels.filter(c => c.groupId === g.id && (!q || c.name.toLowerCase().includes(q)));
        if (!list.length) return '';
        const collapsed = !q && !!state.collapsedGroups[g.id];
        return `
          <div class="space-y-0.5">
            <button onclick="state.collapsedGroups['${g.id}']=!state.collapsedGroups['${g.id}']; renderChannelView();" class="w-full px-2 py-1 text-[11px] font-medium flex items-center justify-between cursor-pointer rounded-md hover:bg-[var(--e-hover)]" style="color: var(--e-muted);">
              <span class="flex items-center gap-1.5"><span>${collapsed ? '▸' : '▾'}</span><span>${g.name}</span></span>
              <span class="tabular-nums">${list.length}</span>
            </button>
            ${collapsed ? '' : list.map(ch => {
              const active = state.activeChannelId === ch.id;
              return `
                <button onclick="state.activeChannelId='${ch.id}'; render();" class="e-btn w-full h-8 px-2.5 text-left text-[13px] flex items-center gap-2 cursor-pointer" style="${active ? 'background: var(--e-active); color: var(--e-accent); font-weight: 600;' : 'color: var(--e-ink2);'}">
                  <span class="text-xs opacity-70">${ch.isPrivate ? '🔒' : '#'}</span>
                  <span class="flex-1 truncate">${ch.name}</span>
                  ${ch.speakMode==='admin_only' ? `<span class="text-[10px]" style="color: var(--e-muted);">公告</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>
        `;
      }).join('') || `<div class="px-2 py-4 text-xs text-center" style="color: var(--e-muted);">无匹配频道</div>`;

      document.getElementById('memberRailList').innerHTML = members.map(m => `
        <div onclick="openDmWith('${m.name}')" class="flex items-center gap-2 p-1.5 rounded-xl e-btn cursor-pointer">
          <span class="w-7 h-7 rounded-full text-white flex items-center justify-center font-semibold text-[11px]" style="background:${m.color};">${m.av}</span>
          <div class="min-w-0 flex-1"><div class="font-medium truncate">${m.name}</div><div class="text-[10px]" style="color: var(--e-muted);">${roles.find(r=>r.code===m.roleCode)?.name}</div></div>
        </div>
      `).join('');

      const ch = channels.find(c => c.id === state.activeChannelId) || channels[0];
      const card = document.getElementById('channelMainCard');
      if (!ch) return;

      if (!canSeeCh(ch)) {
        card.innerHTML = `
          <div class="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-4">
            <div class="w-14 h-14 rounded-full orb flex items-center justify-center text-white text-xl" style="background: var(--e-ai-grad);">🔒</div>
            <div class="space-y-1.5">
              <h3 class="text-lg font-semibold">「${ch.name}」为私有频道</h3>
              <p class="text-xs max-w-sm leading-relaxed" style="color: var(--e-muted);">你当前是普通成员视角，暂未获得授权。社群主或管理员可在「管理 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg> 频道与授权」里按角色或成员放行。</p>
            </div>
            <button onclick="setPersona('owner'); state.editChId='${ch.id}'; openManageSheet('channels');" class="pill pill-primary">切回社群主去授权</button>
          </div>
        `;
        return;
      }

      const canSpeak = ch.speakMode === 'all' || hasPerm('post_in_readonly');
      card.innerHTML = `
        <div class="px-5 py-3.5 border-b flex items-center justify-between shrink-0" style="border-color: var(--e-border);">
          <div class="flex items-center gap-2 min-w-0">
            <span class="font-semibold text-[15px] truncate">${ch.isPrivate ? '🔒' : '#'} ${ch.name}</span>
            ${ch.isPrivate ? `<span class="text-[10px] px-2 py-0.5 rounded-full font-medium" style="background: var(--e-active); color: var(--e-accent);">私有 · ${ch.access.length} 条授权</span>` : ''}
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button onclick="openMsgSearchModal()" class="pill pill-sm pill-glass">搜索</button>
            ${hasPerm('manage_posts') ? `<button onclick="openAiPalette('把当前频道刚才的精华整理成干货帖草稿')" class="pill pill-sm pill-ai">✦ 聊天转干货</button>` : `<button onclick="openAiPalette('帮我总结当前频道刚才聊了啥')" class="pill pill-sm pill-ai">✦ AI 总结</button>`}
            <button onclick="toggleMemberRail()" class="pill pill-sm pill-glass">成员</button>
          </div>
        </div>
        <div id="channelMsgs" class="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div class="flex justify-center">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px]" style="background: rgba(217,119,6,0.07); color: var(--e-ink2); border: 1px solid rgba(217,119,6,0.14);">
              <strong style="color: var(--e-amber);">安全提醒</strong>
              <span>文明交流，谨防站外转账与诈骗引流；发现违规可悬停消息一键举报</span>
            </span>
          </div>
          ${channelMessages.map(m => {
            if (m.recalled) {
              return `<div class="flex justify-center py-1"><span class="text-[11px] px-3 py-0.5 rounded-md" style="background: var(--e-subtle); color: var(--e-muted);">${m.author} 撤回了一条消息</span></div>`;
            }
            const me = currentSender();
            const isMine = m.author === me.author;
            return `
            <div class="msg-row group relative flex items-start gap-3 p-2 -mx-2 rounded-xl transition hover:bg-[var(--e-hover)]">
              <div class="w-9 h-9 rounded-full text-white text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5" style="background:${m.color};">${m.avatar}</div>
              <div class="flex-1 min-w-0 space-y-1">
                <div class="flex items-baseline gap-2"><span class="font-semibold text-sm">${m.author}</span><span class="text-[10px] px-1.5 py-0.5 rounded" style="background: var(--e-subtle); color: var(--e-muted);">${m.role}</span><span class="text-[11px]" style="color: var(--e-muted);">${m.time}</span></div>
                ${m.quote ? `<div class="text-xs px-2.5 py-1 rounded-lg border-l-2 truncate" style="background: var(--e-subtle); border-color: var(--e-accent); color: var(--e-muted);">↩ ${m.quote}</div>` : ''}
                ${m.isImage ? `<div class="w-56 h-32 rounded-xl flex items-center justify-center text-xs font-medium text-white shadow-sm" style="background: linear-gradient(135deg,#818CF8,#38BDF8);">分镜参考图_03.png</div>` : `<p class="text-[14px] leading-relaxed">${m.text}</p>`}
                ${m.translation && !m.hideTrans ? `<div class="mt-1 text-xs px-3 py-1.5 rounded-lg inline-block" style="background: var(--e-subtle); color: var(--e-muted);"><span style="color: var(--e-accent);" class="font-medium mr-1">译</span>${m.translation}</div>` : ''}
              </div>
              <div class="msg-actions absolute right-2 -top-2 flex items-center gap-0.5 px-1.5 py-1 rounded-lg e-card text-[11px]">
                <button onclick="setReply('${m.author}','${(m.text||'图片').slice(0,20).replace(/'/g,'')}')" class="px-2 py-0.5 rounded-md e-btn cursor-pointer">回复</button>
                ${!m.isImage ? `<button onclick="toggleMsgTranslate('${m.id}')" class="px-2 py-0.5 rounded-md e-btn cursor-pointer">${m.translation && !m.hideTrans ? '收起译文' : '翻译'}</button>` : ''}
                <button onclick="showToast('已复制消息')" class="px-2 py-0.5 rounded-md e-btn cursor-pointer">复制</button>
                ${isMine ? `<button onclick="recallChMsg('${m.id}')" class="px-2 py-0.5 rounded-md e-btn cursor-pointer" style="color: var(--e-muted);">撤回</button>` : `<button onclick="openReportModal('频道消息 · ${m.author}')" class="px-2 py-0.5 rounded-md e-btn cursor-pointer" style="color: var(--e-amber);">举报</button>`}
                ${hasPerm('manage_posts') ? `<button onclick="openAiPalette('把「${m.author}」这条消息整理成干货帖')" class="px-2 py-0.5 rounded-md e-btn cursor-pointer" style="color: var(--e-accent);">✦ 转干货</button>` : ''}
                ${hasPerm('manage_channels') && !isMine ? `<button onclick="channelMessages=channelMessages.filter(x=>x.id!=='${m.id}'); renderChannelView(); showToast('管理员已删除该消息');" class="px-2 py-0.5 rounded-md e-btn cursor-pointer" style="color: var(--e-danger);">删除</button>` : ''}
              </div>
            </div>
          `;
          }).join('')}
        </div>
        ${state.replyTarget ? `<div class="px-4 py-2 border-t flex items-center justify-between text-xs" style="border-color: var(--e-border); background: var(--e-subtle);"><span class="truncate" style="color: var(--e-ink2);">回复 ${state.replyTarget}</span><button onclick="state.replyTarget=null; renderChannelView();" class="cursor-pointer ml-2">✕</button></div>` : ''}
        <div class="p-3 pt-2 shrink-0 border-t" style="border-color: var(--e-border);">
          ${canSpeak
            ? `<div class="e-glass rounded-xl p-1.5 pl-2.5 flex items-center gap-2">
                 <button onclick="insertAtAi()" class="pill pill-sm pill-ai shrink-0">✦ @奇点</button>
                 <input id="chInput" type="text" placeholder="发消息到 ${ch.name}，或 @奇点 整理成干货…" class="flex-1 bg-transparent outline-none text-sm py-1" style="color: var(--e-ink);" onkeydown="if(event.key==='Enter') sendChMsg()" />
                 <button onclick="sendDemoImage()" class="w-8 h-8 rounded-lg e-btn flex items-center justify-center cursor-pointer text-xs" title="发图片">图</button>
                 <button onclick="sendChMsg()" class="pill pill-primary h-8">发送</button>
               </div>`
            : `<div class="rounded-lg py-2 text-center text-xs" style="background: var(--e-subtle); color: var(--e-muted);">本频道已设为公告模式，仅管理员可发言</div>`
          }
        </div>
      `;
    }

    function renderForumView() {
      const tags = ['全部','精华','拉片拆解','工具实操','避坑指南'];
      document.getElementById('forumFilterBar').innerHTML = tags.map(t => {
        const a = state.forumFilter === t;
        return `<button onclick="state.forumFilter='${t}'; render();" class="pill pill-sm ${a?'pill-soft':'pill-ghost'}">${t==='精华'?'✦ 精华':t}</button>`;
      }).join('');

      let list = [...posts].sort((a,b) => (b.pinned?1:0) - (a.pinned?1:0));
      if (state.forumFilter === '精华') list = list.filter(p => p.essence);
      else if (state.forumFilter !== '全部') list = list.filter(p => p.tag === state.forumFilter);

      const canMod = hasPerm('manage_posts');
      document.getElementById('forumGrid').innerHTML = list.map(p => `
        <article class="px-5 py-4 transition hover:bg-[var(--e-hover)] flex flex-col gap-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 flex-wrap text-[11px] min-w-0">
              ${p.pinned ? `<span class="px-1.5 py-0.5 rounded font-semibold" style="background: var(--e-active); color: var(--e-accent);">置顶</span>` : ''}
              ${p.essence ? `<span class="px-1.5 py-0.5 rounded font-semibold" style="background: rgba(217,119,6,0.12); color: var(--e-amber);">✦ 精华</span>` : ''}
              ${p.locked ? `<span class="px-1.5 py-0.5 rounded" style="background: var(--e-subtle); color: var(--e-muted);">锁评</span>` : ''}
              <span class="px-1.5 py-0.5 rounded" style="background: var(--e-subtle); color: var(--e-ink2);">${p.tag}</span>
              <h3 onclick="openPostDetail('${p.id}')" class="font-semibold text-[14.5px] cursor-pointer hover:underline truncate">${p.title}</h3>
            </div>
            ${canMod ? `<div class="flex items-center gap-0.5 text-[11px] shrink-0"><button onclick="togglePost('${p.id}','pinned')" class="px-2 py-0.5 rounded-md e-btn cursor-pointer" style="color: var(--e-ink2);">${p.pinned?'取消置顶':'置顶'}</button><button onclick="togglePost('${p.id}','essence')" class="px-2 py-0.5 rounded-md e-btn cursor-pointer" style="color: var(--e-ink2);">${p.essence?'取消精华':'精华'}</button><button onclick="togglePost('${p.id}','locked')" class="px-2 py-0.5 rounded-md e-btn cursor-pointer" style="color: var(--e-muted);">${p.locked?'解锁':'锁评'}</button></div>` : ''}
          </div>
          <div onclick="openPostDetail('${p.id}')" class="cursor-pointer text-xs leading-relaxed flex items-baseline gap-1.5" style="color: var(--e-ink2);">
            <span class="shrink-0 font-medium" style="color: var(--e-accent);">✦ AI 精华</span>
            <span class="truncate">${p.aiSummary}</span>
          </div>
          <div class="flex items-center justify-between text-[11.5px]" style="color: var(--e-muted);">
            <span>${p.author} · ${p.time}</span>
            <button onclick="openPostDetail('${p.id}')" class="cursor-pointer hover:underline" style="color: var(--e-ink2);">💬 ${p.comments.length} 条回复</button>
          </div>
        </article>
      `).join('');

      if (state.activePostId) {
        const p = posts.find(x => x.id === state.activePostId);
        if (!p) { closePostDetail(); return; }
        document.getElementById('detailModBar').innerHTML = (canMod ? `
          <button onclick="togglePost('${p.id}','pinned')" class="pill pill-sm ${p.pinned?'pill-soft':'pill-glass'}">${p.pinned?'取消置顶':'置顶'}</button>
          <button onclick="togglePost('${p.id}','essence')" class="pill pill-sm ${p.essence?'pill-soft':'pill-glass'}">${p.essence?'取消精华':'设为精华'}</button>
          <button onclick="togglePost('${p.id}','locked')" class="pill pill-sm pill-glass">${p.locked?'解锁评论':'锁定评论'}</button>
          <button onclick="askDeletePost('${p.id}')" class="pill pill-sm bg-rose-500 text-white">删除</button>
        ` : '') + `<button onclick="openReportModal('干货帖：《${p.title.slice(0,16)}》')" class="pill pill-sm pill-ghost" style="color: var(--e-muted);">举报此帖</button>`;
        document.getElementById('postDetailCard').innerHTML = `
          <div class="flex items-center gap-1.5 flex-wrap text-xs">
            ${p.pinned ? `<span class="px-2 py-0.5 rounded-full font-semibold" style="background: var(--e-active); color: var(--e-accent);">置顶</span>` : ''}
            ${p.essence ? `<span class="px-2 py-0.5 rounded-full font-semibold" style="background: rgba(217,119,6,0.12); color: var(--e-amber);">✦ 精华</span>` : ''}
            <span class="px-2 py-0.5 rounded-full" style="background: var(--e-subtle);">${p.tag}</span>
            <span style="color: var(--e-muted);">${p.author} · ${p.time}</span>
          </div>
          <h2 class="text-xl font-semibold">${p.title}</h2>
          <div class="e-ai p-3.5 text-xs leading-relaxed"><span class="font-semibold">✦ AI 30 秒精华：</span><span style="color: var(--e-ink2);">${p.aiSummary}</span></div>
          <p class="text-sm leading-relaxed" style="color: var(--e-ink2);">${p.body}</p>
          <div class="pt-4 border-t space-y-3" style="border-color: var(--e-border);">
            <div class="text-xs font-semibold">子话题讨论 (${p.comments.length})</div>
            ${p.comments.map(c => `<div class="p-3 rounded-2xl text-xs flex justify-between gap-2" style="background: var(--e-subtle);"><div><div class="font-semibold">${c.author} <span class="font-normal ml-1" style="color: var(--e-muted);">${c.time}</span></div><div class="mt-1" style="color: var(--e-ink2);">${c.text}</div></div>${canMod?`<button onclick="delComment('${p.id}','${c.id}')" class="text-[11px] cursor-pointer" style="color: var(--e-danger);">删评</button>`:''}</div>`).join('') || `<div class="text-xs" style="color: var(--e-muted);">暂无评论</div>`}
            ${p.locked
              ? `<div class="p-3 rounded-full text-xs text-center" style="background: var(--e-subtle); color: var(--e-muted);">管理员已锁定此帖评论</div>`
              : `<div class="flex gap-2 pt-1"><input id="threadReplyInput" type="text" placeholder="写下你的补充…" class="flex-1 h-9 px-4 rounded-full text-xs outline-none" style="background: var(--e-subtle); color: var(--e-ink);" onkeydown="if(event.key==='Enter') addComment('${p.id}')" /><button onclick="addComment('${p.id}')" class="pill pill-primary h-9">回复</button></div>`
            }
          </div>
        `;
      }
    }

    function renderVoiceSpeakers() {
      const list = [
        { name: '苏晴 · 主持', av: '苏', color: '#FB7185', sp: true },
        { name: 'Kenji · 嘉宾', av: 'K', color: '#F59E0B', sp: false },
        { name: '奇点 AI · 速记', av: '✦', color: 'var(--e-ai-grad)', orb: true }
      ];
      if (state.onSeat) list.unshift({ name: '林远 (我)', av: '林', color: 'var(--e-accent)', sp: state.micOn });
      document.getElementById('voiceSpeakers').innerHTML = list.map(s => `
        <div class="flex flex-col items-center gap-2.5">
          <div class="w-20 h-20 rounded-full ${s.orb?'orb':''} flex items-center justify-center text-white text-xl font-semibold relative" style="background:${s.color}; ${s.sp?'box-shadow:0 0 0 6px var(--e-active);':''}">
            ${s.av}
            ${s.sp?`<span class="absolute -bottom-1.5 px-2 py-0.5 rounded-full text-[10px] text-white font-medium" style="background: var(--e-online);">发言中</span>`:''}
          </div>
          <span class="text-sm font-medium">${s.name}</span>
        </div>
      `).join('');
      document.getElementById('seatToggleBtn').textContent = state.onSeat ? '下麦旁听' : '申请上麦';
      document.getElementById('micToggleBtn').textContent = state.micOn ? '麦克风：开' : '麦克风：静音';
    }

    function renderManageSheet() {
      const wrap = document.getElementById('manageBackdrop');
      wrap.classList.toggle('hidden', !state.manageOpen);
      if (!state.manageOpen) return;

      const tabPermMap = {
        general: hasPerm('manage_channels') || hasPerm('manage_roles'),
        channels: hasPerm('manage_channels'),
        roles: hasPerm('manage_roles'),
        posts: hasPerm('manage_posts'),
        members: hasPerm('approve_join') || hasPerm('manage_roles')
      };
      if (!tabPermMap[state.manageTab]) {
        state.manageTab = Object.keys(tabPermMap).find(k => tabPermMap[k]) || 'channels';
      }
      document.querySelectorAll('.m-pill').forEach(b => {
        const k = b.dataset.mtab;
        b.classList.toggle('hidden', !tabPermMap[k]);
        b.classList.toggle('active', k === state.manageTab);
      });

      const body = document.getElementById('manageSheetBody');
      if (state.manageTab === 'general') {
        const cm = COSMOS_META[state.cosmos];
        const isOwner = state.persona === 'owner';
        body.innerHTML = `
          <div class="max-w-lg space-y-5 text-xs">
            <div class="space-y-1.5">
              <label class="font-medium" style="color: var(--e-ink2);">宇宙名称</label>
              <input id="editCosmosName" value="${cm.name}" class="w-full h-9 px-3 rounded-lg border outline-none text-sm" style="background: var(--e-surface); border-color: var(--e-border); color: var(--e-ink);" />
            </div>
            <div class="flex items-center justify-between py-2 border-t" style="border-color: var(--e-border);">
              <div><div class="font-medium text-[13px]">宇宙可见性</div><div style="color: var(--e-muted);">公开宇宙可通过链接预览，私密宇宙仅受邀成员可见</div></div>
              <div class="seg-track">
                <button onclick="COSMOS_META[state.cosmos].vis='公开'; render(); showToast('已设为公开宇宙');" class="seg-btn ${cm.vis==='公开'?'active':''}">公开</button>
                <button onclick="COSMOS_META[state.cosmos].vis='私密'; render(); showToast('已设为私密宇宙');" class="seg-btn ${cm.vis==='私密'?'active':''}">私密</button>
              </div>
            </div>
            <div class="flex justify-end">
              <button onclick="COSMOS_META[state.cosmos].name=document.getElementById('editCosmosName').value.trim()||cm.name; render(); showToast('宇宙基础信息已保存');" class="pill pill-primary">保存基础设置</button>
            </div>
            ${isOwner ? `
              <div class="pt-4 mt-4 border-t space-y-2.5" style="border-color: var(--e-border);">
                <div class="font-semibold" style="color: var(--e-danger);">危险操作（仅社群主可见）</div>
                <div class="flex flex-wrap gap-2">
                  <button onclick="openConfirm('转让社群主','确认将「${cm.name}」的社群主身份转让给管理员苏晴吗？',()=>{ setPersona('admin'); closeManageSheet(); showToast('已转让社群主给苏晴'); })" class="pill pill-glass">转让社群主</button>
                  <button onclick="openConfirm('解散此宇宙','解散后该宇宙所有频道与干货将不可恢复，确定解散「${cm.name}」吗？',()=>{ closeManageSheet(); setStage('cold'); showToast('宇宙已解散'); })" class="pill bg-rose-500 text-white">解散宇宙</button>
                </div>
              </div>
            ` : ''}
          </div>
        `;
      } else if (state.manageTab === 'channels') {
        const ch = channels.find(c => c.id === state.editChId) || channels[0];
        body.innerHTML = `
          <div class="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div class="md:col-span-5 space-y-4">
              <div class="flex items-center justify-between"><span class="text-xs font-semibold" style="color: var(--e-muted);">分组与频道</span><button onclick="groups.push({id:'g'+Date.now(),name:'新分组'}); render(); showToast('已新建分组')" class="pill pill-sm pill-soft">+ 分组</button></div>
              <div class="space-y-4">
                ${groups.map(g => {
                  const list = channels.filter(c => c.groupId === g.id);
                  const empty = list.length === 0;
                  return `
                    <div class="space-y-1">
                      <div class="flex items-center justify-between px-2 text-xs">
                        <span class="font-medium" style="color: var(--e-muted);">${g.name} (${list.length})</span>
                        <div class="flex items-center gap-2">
                          <button onclick="addChannel('${g.id}')" class="text-[11px] cursor-pointer" style="color: var(--e-accent);">+ 频道</button>
                          <button onclick="${empty ? `deleteGroup('${g.id}')` : `showToast('非空分组不可直接删除，请先移走组内频道')`}" class="text-[11px] cursor-pointer" style="color:${empty?'var(--e-danger)':'var(--e-muted)'}; opacity:${empty?'1':'0.4'};">删除</button>
                        </div>
                      </div>
                      ${list.map(c => `<button onclick="state.editChId='${c.id}'; render();" class="e-btn w-full px-3 py-2 text-left text-xs flex justify-between cursor-pointer" style="${ch.id===c.id?'background: var(--e-active); color: var(--e-accent); font-weight:600;':''}"><span>${c.isPrivate?'🔒':'#'} ${c.name}</span><span class="text-[10px]" style="color: var(--e-muted);">${c.isPrivate?'私有':'公开'}</span></button>`).join('') || `<div class="px-3 py-1 text-[11px]" style="color: var(--e-muted);">空分组</div>`}
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
            <div class="md:col-span-7 space-y-5 md:pl-6 md:border-l" style="border-color: var(--e-border);">
              <div class="flex items-center justify-between"><h3 class="font-semibold text-base">${ch.isPrivate?'🔒':'#'} ${ch.name}</h3><button onclick="deleteCh('${ch.id}')" class="pill pill-sm pill-ghost" style="color: var(--e-danger);">删除频道</button></div>
              <div class="space-y-3 text-xs">
                <div class="flex items-center justify-between py-2">
                  <div><div class="font-medium text-[13px]">频道可见性</div><div style="color: var(--e-muted);">私有频道仅对下方白名单可见</div></div>
                  <div class="seg-track">
                    <button onclick="chSet('${ch.id}','isPrivate',false)" class="seg-btn ${!ch.isPrivate?'active':''}">公开</button>
                    <button onclick="chSet('${ch.id}','isPrivate',true)" class="seg-btn ${ch.isPrivate?'active':''}">私有</button>
                  </div>
                </div>
                <div class="flex items-center justify-between py-2 border-t" style="border-color: var(--e-border);">
                  <div><div class="font-medium text-[13px]">发言权限</div><div style="color: var(--e-muted);">公告类频道可设为仅管理员发言</div></div>
                  <div class="seg-track">
                    <button onclick="chSet('${ch.id}','speakMode','all')" class="seg-btn ${ch.speakMode==='all'?'active':''}">全员</button>
                    <button onclick="chSet('${ch.id}','speakMode','admin_only')" class="seg-btn ${ch.speakMode==='admin_only'?'active':''}">仅管理员</button>
                  </div>
                </div>
              </div>
              ${ch.isPrivate ? `
                <div class="p-4 rounded-xl border space-y-3 text-xs" style="background: var(--e-surface); border-color: var(--e-border);">
                  <div class="font-semibold text-[13px]">私有频道访问授权名单</div>
                  <div class="flex flex-wrap items-center gap-2">
                    <div class="seg-track">
                      <button onclick="state.grantKind='role'; render();" class="seg-btn ${state.grantKind==='role'?'active':''}">按角色</button>
                      <button onclick="state.grantKind='user'; render();" class="seg-btn ${state.grantKind==='user'?'active':''}">按成员</button>
                    </div>
                    <select id="grantSel" class="flex-1 h-[34px] px-3 rounded-[9px] outline-none border text-xs cursor-pointer" style="background: var(--e-bg); border-color: var(--e-border); color: var(--e-ink);">
                      ${state.grantKind==='role' ? roles.filter(r=>r.code!=='owner').map(r=>`<option value="${r.code}">${r.name}</option>`).join('') : members.filter(m=>m.roleCode!=='owner').map(m=>`<option value="${m.id}">${m.name}</option>`).join('')}
                    </select>
                    <button onclick="grantCh('${ch.id}')" class="pill pill-primary h-[34px]">+ 授权</button>
                  </div>
                  <div class="flex flex-wrap gap-1.5 pt-1">
                    ${ch.access.map((a,i) => `<span class="inline-flex items-center gap-2 px-2.5 h-7 rounded-lg text-xs" style="background: var(--e-subtle); color: var(--e-ink2);">${a.type==='role'?'角色 · '+roles.find(r=>r.code===a.id)?.name:'成员 · '+members.find(m=>m.id===a.id)?.name}<button onclick="revokeCh('${ch.id}',${i})" class="cursor-pointer opacity-55 hover:opacity-100">✕</button></span>`).join('') || `<span style="color: var(--e-muted);">暂无额外授权</span>`}
                  </div>
                </div>
              ` : ''}
            </div>
          </div>
        `;
      } else if (state.manageTab === 'roles') {
        const r = roles.find(x => x.code === state.editRoleCode) || roles[0];
        const canEdit = hasPerm('manage_roles') && !r.locked;
        body.innerHTML = `
          <div class="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div class="md:col-span-4 space-y-2">
              <div class="flex items-center justify-between mb-2"><span class="text-xs font-semibold" style="color: var(--e-muted);">身份角色</span><button onclick="addRole()" class="pill pill-sm pill-soft">+ 新角色</button></div>
              ${roles.map(x => `<button onclick="state.editRoleCode='${x.code}'; render();" class="e-btn w-full px-3.5 py-2.5 text-left text-xs flex justify-between cursor-pointer" style="${r.code===x.code?'background: var(--e-active); color: var(--e-accent); font-weight:600;':''}"><span>${x.name} ${x.locked?'🔒':''}</span><span style="color: var(--e-muted);">${x.perms.length} 项</span></button>`).join('')}
            </div>
            <div class="md:col-span-8 md:pl-6 md:border-l space-y-3" style="border-color: var(--e-border);">
              <div class="font-semibold text-base pb-1">${r.name} 权限矩阵</div>
              ${PERMS.map(p => {
                const on = r.perms.includes(p.code);
                return `<div class="p-3.5 rounded-2xl flex items-center justify-between gap-3" style="background: var(--e-bg);"><div><div class="text-[13px] font-medium">${p.label}</div><div class="text-xs" style="color: var(--e-muted);">${p.desc}</div></div><div onclick="${canEdit?`togglePerm('${r.code}','${p.code}')`:`showToast('系统锁定或无权修改')`}" class="switch" style="background:${on?'var(--e-accent)':'rgba(128,136,160,0.3)'}; opacity:${canEdit?'1':'0.45'};"><div class="switch-dot" style="left:${on?'18px':'2px'};"></div></div></div>`;
              }).join('')}
            </div>
          </div>
        `;
      } else if (state.manageTab === 'posts') {
        body.innerHTML = `<div class="space-y-3">${posts.map(p => `<div class="p-4 rounded-[18px] flex flex-wrap items-center justify-between gap-3" style="background: var(--e-bg);"><div class="min-w-0 flex-1"><div class="font-medium text-sm truncate">${p.pinned?'[置顶] ':''}${p.essence?'[精华] ':''}${p.title}</div><div class="text-xs mt-0.5" style="color: var(--e-muted);">${p.author} · ${p.tag} · ${p.locked?'已锁评':'开放评论'}</div></div><div class="flex items-center gap-1.5"><button onclick="togglePost('${p.id}','pinned')" class="pill pill-sm ${p.pinned?'pill-soft':'pill-glass'}">${p.pinned?'取消置顶':'置顶'}</button><button onclick="togglePost('${p.id}','essence')" class="pill pill-sm ${p.essence?'pill-soft':'pill-glass'}">${p.essence?'取消精华':'精华'}</button><button onclick="togglePost('${p.id}','locked')" class="pill pill-sm pill-glass">${p.locked?'解锁':'锁评'}</button><button onclick="askDeletePost('${p.id}')" class="pill pill-sm bg-rose-500 text-white">删除</button></div></div>`).join('')}</div>`;
      } else {
        const canAssignRole = hasPerm('manage_roles');
        body.innerHTML = `<div class="space-y-3">${members.map(m => `<div class="p-3.5 rounded-xl flex items-center justify-between gap-3" style="background: var(--e-bg);"><div class="flex items-center gap-3"><span class="w-9 h-9 rounded-full text-white text-xs font-semibold flex items-center justify-center" style="background:${m.color};">${m.av}</span><div><div class="font-medium text-sm">${m.name}</div><div class="text-xs" style="color: var(--e-online);">在线</div></div></div>${m.roleCode==='owner' || !canAssignRole ? `<span class="pill pill-sm pill-soft">${roles.find(r=>r.code===m.roleCode)?.name}</span>` : `<select onchange="setMemberRole('${m.id}',this.value)" class="h-8 px-3 rounded-lg text-xs outline-none border" style="background: var(--e-surface); border-color: var(--e-border); color: var(--e-ink);">${roles.filter(r=>r.code!=='owner').map(r=>`<option value="${r.code}" ${m.roleCode===r.code?'selected':''}>${r.name}</option>`).join('')}</select>`}</div>`).join('')}</div>`;
      }
    }

    function renderDrawer() {
      const has = !!state.drawer;
      document.getElementById('drawerBackdrop').classList.toggle('hidden', !has);
      const panel = document.getElementById('rightDrawer');
      panel.classList.toggle('hidden', !has);
      const canExpand = state.drawer === 'messages';
      document.getElementById('drawerExpandBtn')?.classList.toggle('hidden', !canExpand);
      panel.style.maxWidth = (canExpand && state.drawerExpanded) ? '660px' : '430px';
      const ico = document.getElementById('drawerExpandIco');
      if (ico) {
        ico.innerHTML = state.drawerExpanded
          ? '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>'
          : '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>';
      }
      if (!has) return;
      ['messages','contacts','notifications','profile'].forEach(d => document.getElementById(`drawer-${d}`).classList.toggle('hidden', d !== state.drawer));
      document.querySelectorAll('.d-tab').forEach(btn => {
        const a = btn.dataset.dtab === state.drawer;
        btn.style.background = a ? 'var(--e-active)' : 'transparent';
        btn.style.color = a ? 'var(--e-accent)' : 'var(--e-muted)';
        btn.style.fontWeight = a ? '600' : '400';
      });
      renderDmList();
      document.getElementById('friendsList').innerHTML = dmPeers.map(p => `<div onclick="openDrawer('messages'); openDmChat('${p.id}')" class="p-2.5 rounded-xl flex items-center justify-between e-btn cursor-pointer"><div class="flex items-center gap-2.5"><span class="w-8 h-8 rounded-full text-white flex items-center justify-center font-semibold" style="background:${p.color};">${p.avatar}</span><div><div class="font-medium text-sm">${p.name}</div><div style="color: var(--e-online);">在线</div></div></div><span style="color: var(--e-muted);">1 对 1 私聊 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg></span></div>`).join('');
      const notifBox = document.getElementById('drawer-notifications');
      notifBox.innerHTML = `
        <div class="flex justify-between"><span class="font-medium" style="color: var(--e-muted);">${hasPerm('approve_join') ? '最新动态与入宇审批' : '我的消息提醒'}</span><button onclick="document.getElementById('notifBadge').classList.add('hidden'); showToast('已全部已读')" class="cursor-pointer" style="color: var(--e-accent);">全部已读</button></div>
        ${hasPerm('approve_join') ? `
          <div class="p-3.5 rounded-xl border space-y-2" style="border-color: var(--e-border); background: var(--e-subtle);">
            <div class="flex justify-between"><span class="font-semibold">宇宙加入申请</span><span style="color: var(--e-muted);">刚刚</span></div>
            <p style="color: var(--e-ink2);">林小夏 申请加入「周末城市搭子小宇宙」</p>
            <div class="flex gap-2 pt-1">
              <button onclick="showToast('已通过加入申请')" class="pill pill-sm pill-primary">同意</button>
              <button onclick="showToast('已忽略')" class="pill pill-sm pill-glass">忽略</button>
            </div>
          </div>
        ` : ''}
        <div onclick="setTab('forum'); closeDrawer()" class="p-3.5 rounded-xl border space-y-1 cursor-pointer e-btn" style="border-color: var(--e-border); background: var(--e-subtle);">
          <div class="flex justify-between"><span class="font-semibold">干货帖收到新回复</span><span style="color: var(--e-muted);">12 分钟前</span></div>
          <p style="color: var(--e-muted);">Kenji 回复了《爆款短剧前 3 集黄金卡点 5 个实操模板》</p>
        </div>
        <div onclick="setTab('channel'); closeDrawer()" class="p-3.5 rounded-xl border space-y-1 cursor-pointer e-btn" style="border-color: var(--e-border); background: var(--e-subtle);">
          <div class="flex justify-between"><span class="font-semibold">频道 @提及</span><span style="color: var(--e-muted);">30 分钟前</span></div>
          <p style="color: var(--e-muted);">苏晴 在 #拉片与剧本交流 提到了你</p>
        </div>
      `;
    }

    function renderDmList() {
      const q = (document.getElementById('dmSearch')?.value || '').trim().toLowerCase();
      document.getElementById('dmListItems').innerHTML = dmPeers.filter(p => p.name.toLowerCase().includes(q)).map(p => `
        <button onclick="openDmChat('${p.id}')" class="e-btn w-full p-2.5 flex items-center gap-3 text-left cursor-pointer">
          <div class="relative shrink-0"><span class="w-10 h-10 rounded-full text-white text-xs font-semibold flex items-center justify-center" style="background:${p.color};">${p.avatar}</span><span class="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white" style="background: var(--e-online);"></span></div>
          <div class="flex-1 min-w-0"><div class="flex justify-between"><span class="font-semibold text-xs">${p.name}</span><span class="text-[10px]" style="color: var(--e-muted);">${p.time}</span></div><div class="flex justify-between gap-2 mt-0.5"><span class="text-[11px] truncate" style="color: var(--e-muted);">${p.preview}</span>${p.unread>0?`<span class="min-w-[16px] h-4 px-1 rounded-full text-[10px] text-white flex items-center justify-center" style="background: var(--e-accent);">${p.unread}</span>`:''}</div></div>
        </button>
      `).join('');
    }

    // All Handlers
    function setStage(s) { state.stage = s; if (s==='active') state.tab = 'brief'; render(); }
    function setPersona(p) { state.persona = p; if (p==='member') state.manageOpen = false; render(); showToast(`当前验权视角：${{owner:'社群主',admin:'管理员',member:'普通成员'}[p]}`); }
    function setTab(t) { if (state.stage!=='active') state.stage='active'; state.tab = t; closePostDetail(); render(); }
    function goHome() { if (state.stage==='active') setTab('brief'); }
    const I18N = {
      zh: { brief: '简报', channel: '频道', forum: '干货', voice: '语音房', manage: '管理', trans: '已开启 · 简体中文' },
      en: { brief: 'Brief', channel: 'Channels', forum: 'Posts', voice: 'Voice', manage: 'Manage', trans: 'On · English' },
      ja: { brief: 'ダイジェスト', channel: 'チャンネル', forum: 'ナレッジ', voice: '音声', manage: '管理', trans: 'オン · 日本語' }
    };
    function setLocale(loc) {
      state.locale = loc;
      const t = I18N[loc] || I18N.zh;
      document.querySelectorAll('.loc-btn').forEach(b => b.classList.toggle('active', b.dataset.loc === loc));
      const setSpan = (sel, txt) => { const el = document.querySelector(sel); if (el) el.textContent = txt; };
      setSpan('[data-tab="brief"] span:last-child', t.brief);
      setSpan('[data-tab="channel"] span:last-child', t.channel);
      setSpan('[data-tab="forum"] span:last-child', t.forum);
      setSpan('[data-tab="voice"] span:last-child', t.voice);
      setSpan('#manageEntryBtn span', t.manage);
      const atl = document.getElementById('autoTransLabel');
      if (atl) atl.textContent = t.trans;
      showToast(loc === 'zh' ? '已切换界面语言：简体中文' : loc === 'en' ? 'Interface language switched to English' : '表示言語を日本語に切り替えました');
    }

    let notifPrefs = { mention: true, sound: true, dnd: false };
    let selectedSound = 'dewdrop';
    let audioCtx = null;

    function playMistoSound(kind = selectedSound, force = false) {
      if (!force && (!notifPrefs.sound || notifPrefs.dnd)) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const now = audioCtx.currentTime;
        const playTone = (freq, start, decay, gainVal, overtoneRatio = 2, overtoneGain = 0.18) => {
          const osc = audioCtx.createOscillator();
          const osc2 = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          const g2 = audioCtx.createGain();
          osc.type = 'sine'; osc2.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + start);
          osc2.frequency.setValueAtTime(freq * overtoneRatio, now + start);
          g.gain.setValueAtTime(0.0001, now + start);
          g.gain.linearRampToValueAtTime(gainVal, now + start + 0.007);
          g.gain.exponentialRampToValueAtTime(0.0001, now + start + decay);
          g2.gain.setValueAtTime(0.0001, now + start);
          g2.gain.linearRampToValueAtTime(gainVal * overtoneGain, now + start + 0.005);
          g2.gain.exponentialRampToValueAtTime(0.0001, now + start + decay * 0.65);
          osc.connect(g); g.connect(audioCtx.destination);
          osc2.connect(g2); g2.connect(audioCtx.destination);
          osc.start(now + start); osc.stop(now + start + decay + 0.04);
          osc2.start(now + start); osc2.stop(now + start + decay + 0.04);
        };
        if (kind === 'dewdrop') {
          playTone(659.25, 0, 0.22, 0.16);
          playTone(987.77, 0.085, 0.30, 0.18);
        } else if (kind === 'starlight') {
          playTone(783.99, 0, 0.22, 0.13);
          playTone(987.77, 0.065, 0.24, 0.15);
          playTone(1174.66, 0.13, 0.36, 0.17);
        } else {
          playTone(523.25, 0, 0.13, 0.18, 2, 0.26);
          playTone(783.99, 0.065, 0.15, 0.16, 2, 0.20);
        }
      } catch (e) {}
    }

    function selectSound(kind) {
      selectedSound = kind;
      document.querySelectorAll('.snd-btn').forEach(b => b.classList.toggle('active', b.dataset.snd === kind));
      playMistoSound(kind, true);
      const map = { dewdrop: '晨露 · Dewdrop', starlight: '星尘 · Starlight', marimba: '轻木 · Soft Marimba' };
      showToast(`已切换提示音：${map[kind]}`);
    }

    function toggleNotifPref(key) {
      notifPrefs[key] = !notifPrefs[key];
      const sw = document.getElementById('sw-' + key);
      const dot = document.getElementById('dot-' + key);
      if (sw && dot) {
        sw.style.background = notifPrefs[key] ? 'var(--e-accent)' : 'rgba(128,136,160,0.32)';
        dot.style.left = notifPrefs[key] ? '18px' : '2px';
      }
      const names = { mention: '新消息与 @提及推送', sound: '消息提示音', dnd: '全局免打扰' };
      showToast(`${names[key]}已${notifPrefs[key] ? '开启' : '关闭'}`);
    }

    function toggleMode() { state.mode = state.mode === 'light' ? 'dark' : 'light'; render(); }
    function toggleCosmosMenu() { document.getElementById('cosmosMenu').classList.toggle('hidden'); }
    function selectCosmos(k) { state.cosmos = k; toggleCosmosMenu(); setStage('active'); showToast(`已进入 ${COSMOS_META[k].name}`); }
    function toggleMemberRail() { document.getElementById('memberRail').classList.toggle('xl:flex'); document.getElementById('memberRail').classList.toggle('hidden'); }

    function setReply(a, s) { state.replyTarget = `${a}：${s}`; renderChannelView(); document.getElementById('chInput')?.focus(); }
    function insertAtAi() { const i = document.getElementById('chInput'); if (i) { i.value = '@奇点 ' + i.value; i.focus(); } }
    function currentSender() {
      return {
        owner: { author: '林远', avatar: '林', color: 'var(--e-accent)', role: '社群主' },
        admin: { author: '苏晴', avatar: '苏', color: '#FB7185', role: '管理员' },
        member: { author: '阿哲', avatar: '哲', color: '#0EA5E9', role: '成员' }
      }[state.persona];
    }
    function sendChMsg() {
      const i = document.getElementById('chInput'); const v = i?.value.trim(); if (!v) return;
      const me = currentSender();
      channelMessages.push({ id: 'm'+Date.now(), author: me.author, avatar: me.avatar, color: me.color, role: me.role, time: '刚刚', text: v, quote: state.replyTarget, translation: null });
      state.replyTarget = null; i.value = ''; renderChannelView(); playMistoSound();
      if (v.includes('@奇点')) setTimeout(() => { channelMessages.push({ id: 'ai'+Date.now(), author: '奇点 AI', avatar: '✦', color: 'var(--e-ai-grad)', role: '助理', time: '刚刚', text: '收到！已结合当前频道整理好结构化要点，可一键沉淀至干货区。', quote: null, translation: null }); renderChannelView(); }, 340);
    }
    function toggleMsgTranslate(id) {
      const m = channelMessages.find(x => x.id === id);
      if (!m) return;
      if (m.translation) { m.hideTrans = !m.hideTrans; }
      else { m.translation = `（自动翻译）${m.text}`; m.hideTrans = false; }
      renderChannelView();
    }
    function recallChMsg(id) {
      const m = channelMessages.find(x => x.id === id);
      if (m) { m.recalled = true; renderChannelView(); showToast('已撤回该条消息'); }
    }
    function sendDemoImage() { const me = currentSender(); channelMessages.push({ id: 'img'+Date.now(), author: me.author, avatar: me.avatar, color: me.color, role: me.role, time: '刚刚', isImage: true, text: '图片', quote: null, translation: null }); renderChannelView(); }

    function openPostDetail(id) { state.activePostId = id; document.getElementById('forumListView').classList.add('hidden'); document.getElementById('forumDetailView').classList.remove('hidden'); renderForumView(); }
    function closePostDetail() { state.activePostId = null; document.getElementById('forumDetailView')?.classList.add('hidden'); document.getElementById('forumListView')?.classList.remove('hidden'); }
    function togglePost(id, f) { const p = posts.find(x => x.id === id); if (p) { p[f] = !p[f]; render(); showToast('帖子状态已更新'); } }
    function addComment(id) { const i = document.getElementById('threadReplyInput'); const v = i?.value.trim(); const p = posts.find(x => x.id === id); if (!v || !p || p.locked) return; p.comments.push({ id: 'c'+Date.now(), author: '林远', time: '刚刚', text: v }); renderForumView(); }
    function delComment(pid, cid) { const p = posts.find(x => x.id === pid); if (p) { p.comments = p.comments.filter(c => c.id !== cid); renderForumView(); showToast('已删评'); } }
    function askDeletePost(id) { const p = posts.find(x => x.id === id); openConfirm('删除干货帖', `确认删除《${p.title}》吗？`, () => { posts = posts.filter(x => x.id !== id); if (state.activePostId === id) closePostDetail(); render(); showToast('已删除'); }); }
    function openPostModal() { document.getElementById('postModal').classList.remove('hidden'); }
    function closePostModal() { document.getElementById('postModal').classList.add('hidden'); }
    function aiPolishPost() { const b = document.getElementById('postBodyInput'); if (!b.value.trim()) b.value = '1. 明确前 3 秒核心冲突；\n2. 人物三视图归档防穿帮；\n3. 集尾留强台词悬念。'; showToast('✦ 奇点 AI 已润色结构'); }
    function publishPost() { const t = document.getElementById('postTitleInput').value.trim(); const b = document.getElementById('postBodyInput').value.trim(); if (!t) return showToast('请输入标题'); posts.unshift({ id:'p'+Date.now(), tag:'工具实操', author:'林远', time:'刚刚', pinned:false, essence:false, locked:false, likes:1, title:t, aiSummary:(b||t).slice(0,42)+'…', body:b||t, comments:[] }); document.getElementById('postTitleInput').value=''; document.getElementById('postBodyInput').value=''; closePostModal(); render(); showToast('已发布干货帖'); }

    function toggleOnSeat() { state.onSeat = !state.onSeat; renderVoiceSpeakers(); showToast(state.onSeat ? '已上麦' : '已下麦旁听'); }
    function toggleMic() { state.micOn = !state.micOn; renderVoiceSpeakers(); }
    function publishNotesToForum() { posts.unshift({ id:'vn'+Date.now(), tag:'拉片拆解', author:'奇点 AI · 语音纪要', time:'刚刚', pinned:false, essence:true, locked:false, likes:1, title:'语音纪要：爆款出海短剧前 3 集卡点拆解', aiSummary:'第一帧抛冲突结果 + 15 秒反转 + 人物三视图归档防穿帮。', body:'整理自「短剧创作者干货社」语音复盘沙龙。', comments:[] }); setTab('forum'); showToast('✦ 语音纪要已同步到干货区'); }

    function openDrawer(n) { state.drawer = n; closeAiPalette(); renderDrawer(); }
    function closeDrawer() { state.drawer = null; renderDrawer(); }
    function toggleDrawerWidth() { state.drawerExpanded = !state.drawerExpanded; renderDrawer(); }
    function openDmChat(id) {
      const p = dmPeers.find(x => x.id === id); if (!p) return;
      state.activeDm = id; p.unread = 0;
      document.getElementById('dmBadge').classList.toggle('hidden', dmPeers.reduce((s,x)=>s+x.unread,0) === 0);
      document.getElementById('dmListView').classList.add('hidden'); document.getElementById('dmChatView').classList.remove('hidden');
      document.getElementById('dmAvatar').textContent = p.avatar; document.getElementById('dmAvatar').style.background = p.color;
      document.getElementById('dmPeerName').textContent = p.name; renderDmStream(p);
    }
    function openDmWith(name) { const p = dmPeers.find(x => x.name.includes(name)) || dmPeers[0]; openDrawer('messages'); openDmChat(p.id); }
    function backToDmList() { state.activeDm = null; document.getElementById('dmChatView').classList.add('hidden'); document.getElementById('dmListView').classList.remove('hidden'); renderDmList(); }
    function renderDmStream(p) {
      const box = document.getElementById('dmStream');
      box.innerHTML = p.msgs.map((m, idx) => {
        if (m.recalled) {
          return `<div class="text-center text-[11px] py-1" style="color: var(--e-muted);">你撤回了一条消息</div>`;
        }
        return m.from === 'me'
          ? `<div class="msg-row group relative flex justify-end pt-3">
               <div class="p-3 rounded-xl rounded-tr-sm max-w-[82%] text-white" style="background: var(--e-accent);">${m.text}</div>
               <div class="msg-actions absolute right-0 -top-1 flex items-center gap-0.5 px-1.5 py-0.5 rounded-md e-card text-[10px]">
                 <button onclick="showToast('已复制')" class="px-1.5 py-0.5 rounded e-btn cursor-pointer">复制</button>
                 <button onclick="recallDmMsg('${p.id}',${idx})" class="px-1.5 py-0.5 rounded e-btn cursor-pointer" style="color: var(--e-muted);">撤回</button>
               </div>
             </div>`
          : `<div class="msg-row group relative pt-3">
               <div class="p-3 rounded-xl rounded-tl-sm max-w-[88%] leading-relaxed" style="background: var(--e-subtle);">
                 <div>${m.text}</div>
                 ${m.trans && !m.hideTrans ? `<div class="mt-1.5 pt-1.5 border-t text-[11px]" style="border-color: var(--e-border); color: var(--e-muted);">译：${m.trans}</div>` : ''}
               </div>
               <div class="msg-actions absolute left-0 -top-1 flex items-center gap-0.5 px-1.5 py-0.5 rounded-md e-card text-[10px]">
                 <button onclick="toggleDmTranslate('${p.id}',${idx})" class="px-1.5 py-0.5 rounded e-btn cursor-pointer">${m.trans && !m.hideTrans ? '收起译文' : '翻译'}</button>
                 <button onclick="showToast('已复制')" class="px-1.5 py-0.5 rounded e-btn cursor-pointer">复制</button>
                 <button onclick="openReportModal('私聊消息 · ${p.name}')" class="px-1.5 py-0.5 rounded e-btn cursor-pointer" style="color: var(--e-amber);">举报</button>
               </div>
             </div>`;
      }).join('');
      box.scrollTop = box.scrollHeight;
    }
    function toggleDmTranslate(pid, idx) {
      const p = dmPeers.find(x => x.id === pid);
      const m = p?.msgs[idx];
      if (!m) return;
      if (m.trans) { m.hideTrans = !m.hideTrans; }
      else { m.trans = '[English] ' + m.text; m.hideTrans = false; }
      renderDmStream(p);
    }
    function recallDmMsg(pid, idx) {
      const p = dmPeers.find(x => x.id === pid);
      if (p?.msgs[idx]) { p.msgs[idx].recalled = true; renderDmStream(p); showToast('已撤回消息'); }
    }
    function sendDm() { const i = document.getElementById('dmInput'); const v = i.value.trim(); const p = dmPeers.find(x => x.id === state.activeDm); if (!v || !p) return; p.msgs.push({ from:'me', text:v, time:'刚刚' }); p.preview = v; p.time = '刚刚'; i.value = ''; renderDmStream(p); playMistoSound(); }
    function acceptFriendReq() { dmPeers.push({ id:'chenmo', name:'陈默', avatar:'墨', color:'#10B981', online:true, unread:0, pinned:false, preview:'我们已成为好友', time:'刚刚', msgs:[{ from:'peer', text:'很高兴认识你！', time:'刚刚' }] }); document.getElementById('friendReqBox').remove(); document.getElementById('contactBadge').classList.add('hidden'); renderDrawer(); showToast('已通过陈默的好友申请'); }
    function startCall(t) { document.getElementById('callBannerText').textContent = `正在与 ${document.getElementById('dmPeerName').textContent} 进行 1 对 1 ${t}通话`; document.getElementById('callBanner').classList.remove('hidden'); }
    function endCall() { document.getElementById('callBanner').classList.add('hidden'); showToast('通话已结束'); }

    function openManageSheet(tab) {
      if (!['manage_channels','manage_posts','manage_roles','approve_join'].some(hasPerm)) {
        return showToast('普通成员无管理权限');
      }
      state.manageOpen = true; state.manageTab = tab; closeDrawer(); renderManageSheet();
    }
    function closeManageSheet() { state.manageOpen = false; renderManageSheet(); }
    function setManageTab(t) { state.manageTab = t; renderManageSheet(); }
    function addChannel(gid) { const id='ch'+Date.now(); channels.push({ id, groupId:gid, name:'新频道 '+(channels.length+1), isPrivate:false, speakMode:'all', access:[] }); state.editChId=id; render(); showToast('已新建频道'); }
    function deleteGroup(gid) { groups = groups.filter(g => g.id !== gid); render(); showToast('已删除空分组'); }
    function deleteCh(id) { channels = channels.filter(c => c.id !== id); state.editChId = channels[0]?.id; render(); showToast('已删除频道'); }
    function chSet(id, f, v) { const c = channels.find(x => x.id === id); if (c) { c[f] = v; render(); showToast('频道配置已保存'); } }
    function grantCh(id) { const c = channels.find(x => x.id === id); const t = document.getElementById('grantSel')?.value; if (c && t && !c.access.some(a => a.type===state.grantKind && a.id===t)) { c.access.push({ type:state.grantKind, id:t }); render(); showToast('已授予访问权限'); } }
    function revokeCh(id, i) { const c = channels.find(x => x.id === id); if (c) { c.access.splice(i, 1); render(); showToast('已收回权限'); } }
    function addRole() { const code='r'+Date.now(); roles.splice(roles.length-1, 0, { code, name:'频道负责人', priority:40, locked:false, perms:['manage_posts'] }); state.editRoleCode=code; render(); showToast('已新建角色'); }
    function togglePerm(rc, pc) { const r = roles.find(x => x.code === rc); if (!r || r.locked) return; const i = r.perms.indexOf(pc); if (i>=0) r.perms.splice(i,1); else r.perms.push(pc); render(); }
    function setMemberRole(mid, rc) { const m = members.find(x => x.id === mid); if (m) { m.roleCode = rc; render(); showToast('成员身份已更新'); } }

    function askColdAi(preset) { const i = document.getElementById('coldAiInput'); const q = preset || i.value.trim(); if (!q) return; if (!preset) i.value=''; const b = document.getElementById('coldAiReply'); b.classList.remove('hidden'); b.innerHTML = `<div class="font-semibold text-xs">✦ 奇点助理</div><div style="color: var(--e-ink2);">收到「${q.replace(/</g,'&lt;')}」。已为你整理好清晰思路，随时可以继续聊，或一键生成专属小宇宙邀朋友一起看。</div>`; }
    function openCreateModal() { document.getElementById('createModal').classList.remove('hidden'); }
    function closeCreateModal() { document.getElementById('createModal').classList.add('hidden'); }
    function setNewVis(v) {
      state.newVis = v;
      document.getElementById('visPrivBtn')?.classList.toggle('active', v === '私密');
      document.getElementById('visPubBtn')?.classList.toggle('active', v === '公开');
    }
    function confirmAiCreateCosmos() { closeCreateModal(); setStage('quiet'); showToast(`✦ 已生成${state.newVis}宇宙`); }

    function toggleAiPalette() { state.aiOpen ? closeAiPalette() : openAiPalette(); }
    function openAiPalette(prefill) { state.aiOpen = true; document.getElementById('aiPalette').classList.remove('hidden'); const i = document.getElementById('aiPaletteInput'); if (prefill) { i.value = prefill; runAiAction(prefill); } else i.focus(); }
    function closeAiPalette() { state.aiOpen = false; document.getElementById('aiPalette').classList.add('hidden'); }
    function runAiAction(preset) {
      const i = document.getElementById('aiPaletteInput'); const q = preset || i.value.trim(); if (!q) return; i.value = '';
      const b = document.getElementById('aiPaletteBody');
      const u = document.createElement('div'); u.className = 'p-2.5 rounded-xl ml-6'; u.style.background = 'var(--e-active)'; u.textContent = q; b.appendChild(u);
      setTimeout(() => { const a = document.createElement('div'); a.className = 'e-ai p-3 space-y-1 leading-relaxed'; a.innerHTML = `<div class="font-semibold">✦ 奇点 AI</div><div style="color: var(--e-ink2);">已结合当前宇宙与站内干货整理完毕，可一键沉淀到干货区或发到频道。</div>`; b.appendChild(a); b.scrollTop = b.scrollHeight; }, 300);
    }

    let discoverCatalog = [
      { key: 'drama', cat: '短剧', name: '短剧创作者干货社', av: '剧', grad: 'linear-gradient(135deg,#6366F1,#38BDF8)', members: 428, online: 36, joined: true, desc: '拉片拆解、分镜经验、出海短剧避坑与晚间语音复盘', sampleCh: '#拉片与剧本交流 · #工具实操心得' },
      { key: 'overseas_drama', cat: '短剧', name: '出海微短剧情报站', av: '海', grad: 'linear-gradient(135deg,#8B5CF6,#EC4899)', members: 196, online: 18, joined: false, desc: '北美/日韩微短剧榜单拆解、本地化台词与投流避坑', sampleCh: '#北美热榜拆解 · #日语台词润色' },
      { key: 'game', cat: '游戏', name: '独立游戏开黑社', av: '游', grad: 'linear-gradient(135deg,#10B981,#0EA5E9)', members: 312, online: 44, joined: true, desc: '联机开黑语音房、零氪攻略沉淀与固定队招募', sampleCh: '#组队大厅 · #攻略配装' },
      { key: 'photo_buddy', cat: '搭子', name: '周末城市扫街摄影搭子', av: '摄', grad: 'linear-gradient(135deg,#F59E0B,#F43F5E)', members: 145, online: 12, joined: false, desc: '同城周末约拍、胶片与调色心得分享，不卷器材', sampleCh: '#同城约拍 · #成片互评' }
    ];
    let discoverCat = '全部';

    function openDiscoverModal() {
      document.getElementById('discoverSearchInput').value = '';
      discoverCat = '全部';
      document.querySelectorAll('.dcat-btn').forEach(b => b.classList.toggle('active', b.dataset.dcat === '全部'));
      document.getElementById('discoverModal').classList.remove('hidden');
      renderDiscoverList();
      document.getElementById('discoverSearchInput').focus();
    }
    function setDiscoverCat(cat) {
      discoverCat = cat;
      document.querySelectorAll('.dcat-btn').forEach(b => b.classList.toggle('active', b.dataset.dcat === cat));
      renderDiscoverList();
    }
    function renderDiscoverList() {
      const q = (document.getElementById('discoverSearchInput')?.value || '').trim().toLowerCase();
      const list = discoverCatalog.filter(x =>
        (discoverCat === '全部' || x.cat === discoverCat) &&
        (!q || x.name.toLowerCase().includes(q) || x.desc.toLowerCase().includes(q) || x.sampleCh.toLowerCase().includes(q))
      );
      document.getElementById('discoverResults').innerHTML = list.map(x => `
        <div class="p-3.5 rounded-xl border flex items-center justify-between gap-3" style="background: var(--e-bg); border-color: var(--e-border);">
          <div class="flex items-start gap-3 min-w-0 flex-1">
            <span class="w-10 h-10 rounded-full text-white font-semibold text-sm flex items-center justify-center shrink-0 mt-0.5" style="background:${x.grad};">${x.av}</span>
            <div class="min-w-0 space-y-1">
              <div class="flex items-center gap-2">
                <span class="font-semibold text-[13.5px] truncate">${x.name}</span>
                <span class="text-[11px]" style="color: var(--e-muted);">${x.members} 人 · <span style="color: var(--e-online);">${x.online} 在线</span></span>
              </div>
              <div class="text-xs leading-snug" style="color: var(--e-ink2);">${x.desc}</div>
              <div class="text-[11px]" style="color: var(--e-muted);">公开频道：${x.sampleCh}</div>
            </div>
          </div>
          ${x.joined
            ? `<button onclick="document.getElementById('discoverModal').classList.add('hidden'); if(COSMOS_META['${x.key}']) selectCosmos('${x.key}'); else showToast('已进入「${x.name}」');" class="pill pill-sm pill-glass shrink-0">进入</button>`
            : `<button onclick="joinDiscoveredCosmos('${x.key}')" class="pill pill-sm pill-primary shrink-0">+ 加入</button>`
          }
        </div>
      `).join('') || `<div class="py-8 text-center" style="color: var(--e-muted);">未找到匹配的公开宇宙或频道，试试切换分类或输入邀请码</div>`;
    }
    function joinDiscoveredCosmos(key) {
      const item = discoverCatalog.find(x => x.key === key);
      if (!item) return;
      item.joined = true;
      item.members += 1;
      renderDiscoverList();
      showToast(`已加入「${item.name}」，已同步到左上角我的宇宙列表`);
    }

    let blockedUsers = [];
    let userProfile = { name: '林远', bio: 'Misto ID · linyuan' };

    // Auth & Secondary Modals Handlers
    function sendSmsCode() {
      const btn = document.getElementById('sendCodeBtn');
      if (btn.disabled) return;
      let sec = 60; btn.disabled = true; btn.textContent = `${sec}s`;
      showToast('验证码已发送（演示码：842619）');
      const timer = setInterval(() => {
        sec--; btn.textContent = sec > 0 ? `${sec}s` : '获取验证码';
        if (sec <= 0) { clearInterval(timer); btn.disabled = false; }
      }, 1000);
    }
    function submitAuthLogin() {
      const phone = document.getElementById('authPhone').value.trim();
      const code = document.getElementById('authCode').value.trim();
      const agree = document.getElementById('authAgree').checked;
      const err = document.getElementById('authErr');
      if (phone.length < 11 || code.length < 4) { err.textContent = '请输入正确的 11 位手机号和验证码'; err.classList.remove('hidden'); return; }
      if (!agree) { err.textContent = '请先阅读并勾选《奇点俱乐部用户协议》与《隐私政策》'; err.classList.remove('hidden'); return; }
      err.classList.add('hidden');
      setStage('active');
      showToast('登录成功，欢迎回到奇点俱乐部');
    }
    let pendingOAuthProvider = '';
    function startOAuthLogin(provider) {
      const agree = document.getElementById('authAgree').checked;
      const err = document.getElementById('authErr');
      if (!agree) {
        err.textContent = `使用 ${provider} 登录前，请先阅读并勾选《奇点俱乐部用户协议》与《隐私政策》`;
        err.classList.remove('hidden');
        return;
      }
      err.classList.add('hidden');
      pendingOAuthProvider = provider;
      document.getElementById('oauthBindTitle').textContent = `${provider} 授权成功`;
      document.getElementById('oauthBindModal').classList.remove('hidden');
    }
    function completeOAuthBind() {
      const p = document.getElementById('bindPhoneInput').value.trim();
      if (p.length < 11) return showToast('请输入正确的 11 位手机号');
      document.getElementById('oauthBindModal').classList.add('hidden');
      setStage('active');
      showToast(`${pendingOAuthProvider} 绑定成功，欢迎回到奇点俱乐部`);
    }
    function askLeaveCosmos() {
      openConfirm('退出当前宇宙', `确认退出「${COSMOS_META[state.cosmos].name}」吗？退出后将不再接收该宇宙消息。`, () => { setStage('cold'); showToast('已退出宇宙'); });
    }
    function openMsgSearchModal() {
      document.getElementById('msgSearchInput').value = '';
      document.getElementById('msgSearchModal').classList.remove('hidden');
      renderMsgSearchResults();
      document.getElementById('msgSearchInput').focus();
    }
    function renderMsgSearchResults() {
      const q = (document.getElementById('msgSearchInput')?.value || '').trim().toLowerCase();
      const hits = channelMessages.filter(m => !m.recalled && !m.isImage && (!q || m.text.toLowerCase().includes(q) || m.author.toLowerCase().includes(q)));
      document.getElementById('msgSearchResults').innerHTML = hits.map(m => `
        <div onclick="document.getElementById('msgSearchModal').classList.add('hidden'); showToast('已定位到 ${m.author} 的消息');" class="p-2.5 rounded-lg e-btn cursor-pointer space-y-0.5" style="background: var(--e-subtle);">
          <div class="flex justify-between"><span class="font-semibold">${m.author}</span><span style="color: var(--e-muted);">${m.time}</span></div>
          <div class="truncate" style="color: var(--e-ink2);">${m.text}</div>
        </div>
      `).join('') || `<div class="py-6 text-center" style="color: var(--e-muted);">无匹配的历史消息</div>`;
    }
    function openAddFriendModal() { document.getElementById('addFriendInput').value=''; document.getElementById('addFriendNote').value=''; document.getElementById('addFriendModal').classList.remove('hidden'); }
    function submitAddFriend() {
      const v = document.getElementById('addFriendInput').value.trim();
      if (!v) return showToast('请输入对方的 Misto ID 或手机号');
      document.getElementById('addFriendModal').classList.add('hidden');
      showToast(`已向「${v}」发送好友申请`);
    }
    function openEditProfileModal() {
      document.getElementById('editNickInput').value = userProfile.name;
      document.getElementById('editBioInput').value = userProfile.bio;
      document.getElementById('editProfileModal').classList.remove('hidden');
    }
    function saveProfileEdit() {
      const n = document.getElementById('editNickInput').value.trim();
      const b = document.getElementById('editBioInput').value.trim();
      if (!n) return showToast('昵称不能为空');
      userProfile.name = n; userProfile.bio = b || userProfile.bio;
      document.getElementById('profName').textContent = n;
      document.getElementById('profAv').textContent = n[0];
      document.getElementById('profBio').textContent = userProfile.bio;
      document.getElementById('editProfileModal').classList.add('hidden');
      showToast('个人资料已更新');
    }
    function openBlockListModal() {
      document.getElementById('blockListModal').classList.remove('hidden');
      renderBlockList();
    }
    function renderBlockList() {
      const box = document.getElementById('blockListBody');
      box.innerHTML = blockedUsers.map((u, i) => `
        <div class="p-2.5 rounded-lg flex items-center justify-between" style="background: var(--e-subtle);">
          <span class="font-medium">${u}</span>
          <button onclick="blockedUsers.splice(${i},1); renderBlockList(); render(); showToast('已解除屏蔽');" class="pill pill-sm pill-glass">解除屏蔽</button>
        </div>
      `).join('') || `<div class="py-6 text-center" style="color: var(--e-muted);">当前暂无已屏蔽用户（举报时勾选屏蔽会出现在这里）</div>`;
    }
    function openLegalModal(kind) {
      document.getElementById('legalTitle').textContent = kind === 'terms' ? '《奇点俱乐部用户协议》摘要' : '《奇点俱乐部隐私政策》摘要';
      document.getElementById('legalContent').innerHTML = kind === 'terms'
        ? `<p>1. 奇点俱乐部（Misto）提供兴趣社群交流与 1 对 1 即时通讯服务，请遵守法律法规与社群公约。</p><p>2. 严禁发布涉诈引流、违法违规、侵权或骚扰信息；平台提供一键举报、屏蔽与 24 小时人工复核机制。</p>`
        : `<p>1. 我们仅收集实现账号实名登录（手机号）与即时通讯所必需的最少信息，不向无关第三方出售个人数据。</p><p>2. 你可随时在「设置 <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" class="inline-block align-middle"><polyline points="9 18 15 12 9 6"/></svg> 安全与合规」中管理黑名单或发起账号自助注销。</p>`;
      document.getElementById('legalModal').classList.remove('hidden');
    }

    let selectedReportReason = '涉嫌诈骗 / 站外引流';
    let currentReportTarget = '';
    function openReportModal(target) {
      currentReportTarget = target;
      document.getElementById('reportTargetLabel').textContent = `举报对象：${target}`;
      document.getElementById('reportNote').value = '';
      document.getElementById('reportBlockCheck').checked = false;
      document.getElementById('reportModal').classList.remove('hidden');
    }
    function closeReportModal() { document.getElementById('reportModal').classList.add('hidden'); }
    function selectReportReason(el, reason) {
      selectedReportReason = reason;
      document.querySelectorAll('#reportReasonGrid .r-opt').forEach(b => {
        const active = b === el;
        b.style.borderColor = active ? 'var(--e-accent)' : 'var(--e-border)';
        b.style.background = active ? 'var(--e-active)' : 'var(--e-subtle)';
        b.style.color = active ? 'var(--e-accent)' : 'var(--e-ink2)';
        b.style.fontWeight = active ? '600' : '400';
      });
    }
    function submitReport() {
      const blocked = document.getElementById('reportBlockCheck').checked;
      if (blocked && currentReportTarget && !blockedUsers.includes(currentReportTarget)) {
        blockedUsers.push(currentReportTarget);
        render();
      }
      closeReportModal();
      showToast(`已收到举报（${selectedReportReason}），24 小时内处理${blocked ? '，并已加入黑名单' : ''}`);
    }

    let confirmAction = null;
    function openConfirm(t, d, fn) { document.getElementById('confirmTitle').textContent = t; document.getElementById('confirmDesc').textContent = d; confirmAction = fn; document.getElementById('confirmModal').classList.remove('hidden'); }
    function closeConfirm() { document.getElementById('confirmModal').classList.add('hidden'); confirmAction = null; }
    document.getElementById('confirmOkBtn').addEventListener('click', () => { if (confirmAction) confirmAction(); closeConfirm(); });

    let tt;
    function showToast(m) { const el = document.getElementById('toast'); el.textContent = m; el.classList.remove('opacity-0'); clearTimeout(tt); tt = setTimeout(() => el.classList.add('opacity-0'), 2300); }

    function closeAllModals() {
      document.querySelectorAll('.m-backdrop').forEach(el => el.classList.add('hidden'));
      confirmAction = null;
    }

    // Click outside dialog (on .m-backdrop) closes any open modal
    document.addEventListener('click', e => {
      if (e.target && e.target.classList && e.target.classList.contains('m-backdrop')) {
        e.target.classList.add('hidden');
        if (e.target.id === 'confirmModal') confirmAction = null;
      }
    });

    window.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); toggleAiPalette(); }
      else if (e.key === 'Escape') { closeAiPalette(); closeDrawer(); closeManageSheet(); closeAllModals(); document.getElementById('cosmosMenu').classList.add('hidden'); }
    });

    render();
