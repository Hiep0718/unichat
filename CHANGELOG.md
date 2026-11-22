# Changelog

## Unreleased

### Added

- Added hand-run SQL scripts for the Khám phá demo data in `infra/scripts/demo-data/`: removing the placeholder "ainhantao" group, seeding 14 public groups with topics, members and posts (12 seed users that cannot sign in, no documents), and removing that seed again. They are not Flyway migrations, so they never run on other environments.
- Added shared button and overlay tokens to the web design system (`--btn-*`, `--tren-anh*`, `--tren-giay*`, `--noi-bat-*`, `--font-page-title`) and a shared `ErrorState` screen for 404, 403 and unexpected errors.
- Gave the mobile Bảng tin tab a header in the same dark style as Trợ lý AI and Tài khoản: title, subtitle, a saved-posts shortcut and tappable "chưa giải đáp" / "bài viết" counts from `/feed/stats`. Bảng tin, Trợ lý AI, Tài khoản and Tin nhắn now share one `UCTabHero` component; Tin nhắn keeps its new-message button and search box inside the band.
- Redesigned the mobile AI assistant: an ask-first "Trợ lý AI" home with the group shown on the question box, a group picker that disables groups without documents, and history grouped by Hôm nay / Hôm qua / Tuần này filtered to the selected group or all groups. The chat screen gained a group switcher, the group's cover with document readiness, suggestions built from ready documents, numbered source chips, "Chỉ tài liệu / Mở rộng" modes and a read-only source list.
- Brought the mobile community feed to parity with web: tappable reactions on posts and comments, a post detail screen with threaded comments, replying, accepting an answer (asker only) and an "assistant is answering" state after an `@AI` mention, plus Mới nhất / Chưa giải đáp / Của tôi / Đã lưu filters served by the API. Bookmarks now go through `/bookmarks`, so the saved list is shared with web.
- Added Work Chat to the mobile app: a "Tin nhắn" tab listing direct and group conversations with search and unread counts, a thread screen that interleaves messages with grouped call history, day separators and a sent status, a contact picker to start a direct conversation, and live delivery over the shared STOMP socket (`@stomp/stompjs` 7.3.0, the same version as web).
- Replaced the mobile liquid-glass tab bar with a dark floating dock: Bảng tin, Nhóm, a centred "Hỏi AI" button (the former "Hội thoại" AI history screen), Tin nhắn and Tài khoản.
- Added a feature-flagged, asynchronous workspace-wide summary path with ingestion-manifest validation, deterministic Chroma chunk reads, hierarchical summaries, cited per-document artifacts, progress and paginated result APIs.
- Added explicit workspace-summary actions and long-running operation polling to the web and mobile chat transport layers.
- Added document-level resume checkpoints, bounded RabbitMQ retries, a verified worker heartbeat, reload recovery and paginated document summaries on web and mobile.
- Added a workspace-scoped manifest repair API for legacy processed documents.
- Added deterministic natural-language routing (`WorkspaceSummaryIntentDetector` + `ChatTaskRouter`) in Core API so collection-wide summary questions automatically reserve `WORKSPACE_SUMMARY` when the summary pipeline is enabled and fall back to Adaptive Retrieval `SUMMARY` when disabled, removing hardcoded summary buttons from web and mobile chat inputs.
- Redesigned the web chat composer (`ChatInputForm` + `KnowledgeModeSwitch`) into a multi-line, context-aware command bar displaying the active workspace prompt, authorized corpus scope badge, accessible knowledge-mode radio switch, IME-safe `Enter`/`Shift+Enter` handling and progressive character limit feedback.

### Changed

- The Tin nhắn conversation list was restyled. A group without a picture now draws two members diagonally inside the same square as one person's avatar, so a group row's name lines up with the others; a two-person group shows one face and "+N" sits in the empty top-right corner. Avatars are 44px, the first row no longer touches the panel's top edge, the open row gets an accent bar, and bold text now marks unread conversations instead of the open one.
- Invite links are now created from the "Mời thành viên" dialog, which gained two tabs: "Qua email" (the existing form) and "Qua link". One click issues a link with the defaults (Thành viên, 7 days, 1 use), with expiry and use limit folded under "Tùy chọn nâng cao". The link is copied straight away, falling back to `execCommand('copy')` over plain HTTP where the Clipboard API does not exist, and closing the dialog over a link that was not copied asks first, because the token is shown only once. Both tabs stay mounted, so switching tabs keeps the link. Cài đặt → Quyền truy cập & Thành viên now only lists links ("Link mời đã tạo") with usage and revoke; the dialog links there. Invite data moved to React Query (`invite-hooks.ts`), so a link issued in the dialog appears in the list at once, and the list shows roles in Vietnamese.
- The sidebar inside a group is now the same as everywhere else: UniChat, Bảng tin, Tất cả nhóm, Tin nhắn, Tài khoản and "Nhóm của bạn". The open group is marked in that list with its "Trợ lý AI" beneath it, and a group in the list opens the group page rather than its assistant. The in-group header, the "Tải tài liệu mới" button (the group's Tệp tab does this) and "Đổi nhóm" (now "Tất cả nhóm") are gone.
- The web sidebar now opens on hover instead of with a collapse button. It rests as a 68px icon rail and expands to 224px with labels when the pointer rests on it for 120 ms (or when it receives keyboard focus). The page slides aside in step with it, so the open sidebar covers nothing. Icons stay in place as it opens, and the notification panel keeps it open. The "Thu gọn" button and the remembered `unichat.rail` setting are gone.

### Fixed

- A pinned post in a group's Bài viết tab no longer shows a black smear down its left edge. The pinned card's 3px left border used `--color-primary`, which resolves to the ink colour in this theme; the border is gone and the "Đã ghim" chip marks the post.
- When the assistant cannot answer an `@AI` mention, the comment thread now says why (for example the AI provider is overloaded or unconfigured, or the asker already has two questions running) instead of one fixed sentence. The web shows the notice the server posted; the server maps the chat operation's error code to a Vietnamese reason and names an unknown code as is.
- Invite links opened by someone not signed in showed "Lời mời không dùng được — Phiên đã thay đổi" on the deployed site, although the link was valid. The preview request was tied to the session generation, and the failed session restore of a signed-out visitor bumped that generation while the preview was in flight, so the answer was thrown away. The preview now uses a public, session-independent request (`fetchPublicJson`). The page calls a link dead only when the server answers 404; any other failure shows "Chưa tải được lời mời" with a retry button.
- `@AI` in a comment now gets an answer. It used to fail every time: the old `AiRetrievalClient` path sent a deprecated service token that the AI Service rejected with 401, and its request lacked the policy fields the AI Service requires. Mentions now run through the same chat operation as the Trợ lý AI (session, membership and cloud-AI policy re-checked before every model call, rate limit and admission applied), and the answer is posted only if the post, the asking comment and the asker's membership are still there. Each mention also appears in the asker's own Trợ lý AI history. See ADR-0007.
- On web in development (React StrictMode), the wait for the assistant's answer stopped after the first check and reported "Trợ lý chưa trả lời" even when the answer arrived. Comments on feed cards now show that message too instead of hiding it. Web and mobile now wait up to 240 s, matching the server's deadline.
- Attachment summaries work again, now on request. They used to be produced automatically after a document was processed, through the same rejected service token as `@AI`, so every attachment ended at "Chưa tạo được tóm tắt". A member now presses "Tóm tắt bằng AI" on a document attached to a post ("Thử tóm tắt lại" after a failed attempt). The summary is produced from that document alone, as the member's own Trợ lý AI request, and is then shown to every member. New endpoints: `POST` and `GET /api/v1/workspaces/{workspaceId}/discussions/{discussionId}/attachments/{attachmentId}/summary`. See ADR-0008.
- Server, web and mobile use one rule for spotting `@AI`: it must stand alone, so `x@ai.edu.vn` or `@aiden` no longer call the assistant.
- Comment avatars now show the author's uploaded picture, or their initial on the colour they chose. `GET /workspaces/{id}/discussions/{id}/replies` and the reply returned by `POST …/replies` carry two new fields, `authorHasAvatar` and `authorAvatarColor` (`authorAvatar` stays and is always null). The comment box shows the signed-in person's own picture from `/users/me`.
- Redesigned the comment thread on feed cards (and the reply style on a post's own page): comments now read before the box to write one, the accepted answer is pinned first, only the first three threads show behind "Xem thêm N bình luận", each comment is a bubble with a single text line of actions (time · Thích · Trả lời · Chấp nhận) and its tally only when there is one, faces are coloured per person instead of a grey initial, nesting is one level, the writer's box is a single growing line with an icon send button and the @AI/@tên hint only while typing, a real assistant answer is tinted and tagged "AI", and the assistant's "could not answer" reply is a status line rather than a comment. The card's footer reaction says "Thích" instead of an unlabelled icon.
- Every dropdown on web now uses the shared `SelectMenu` instead of a native `<select>`, so none opens the operating system's grey list: the ask-box group picker and group sort, member roles, invite role and expiry, the post composer's group, document page size, the create-group visibility (with each level's description), and the admin audit, metrics and AI Studio filters and key checks. It keeps listbox semantics and the arrow/Home/End/Enter/Escape keys, has a compact pill and a form-field variant, follows its trigger on scroll, flips above near the bottom of the screen, and is portalled so `overflow: hidden` containers and modals cannot clip it.
- Group cards in "Tất cả nhóm" and "Gần đây" on web now label their topics (up to two, in vocabulary order, glass chips over the cover; plain chips in list view). Topics previously only chose the cover picture, so a reader had to guess from the photograph what a group was about.
- Mobile now uses the web colour system: one accent (`#045CDF`) for every primary action instead of three (send buttons and feed chips used `#3346F5` and navy `#1E3A8A`), the web ink and border greys instead of Tailwind slate, and no leftovers of the old navy/teal palette in the assistant's "thinking" panel and conversation list. All mobile palettes now point at one `palette` copied from the web `:root`, with a test that fails when the two drift apart.
- Mobile buttons follow the web convention: accent primary, outlined secondary, pill-shaped, no glow; icon buttons (send, back, call, new chat) are round. Segmented toggles look like the web ones, and the assistant's "Chỉ tài liệu / Mở rộng" switch is a segmented control instead of black chips. The user's question bubble in the assistant chat uses the accent, like web.
- Mobile cards are separated by a 1px border like web instead of a drop shadow; tab header titles use the web page-title size (24 px).
- The mobile group tab says "nhóm" instead of "Workspace"/"không gian", with the web wording ("Nhóm của tôi", "Tất cả nhóm", "Tạo nhóm"), and assistant summary errors match the web messages.
- The decorative paper stack in the mobile tab header no longer covers the action button and subtitle on Bảng tin, Trợ lý AI and Tin nhắn, and the feed's stat tiles are solid so nothing shows through.
- The mobile group summary ("Xem tóm tắt từng tài liệu") is now styled, with web-style "Mở nguồn" chips, instead of plain unstyled text.
- Web dark mode: the AI assistant page, Knowledge Studio, citation drawer, Admin AI Studio and the Admin group and document tables used hard-coded light colours (807 literals) and became unreadable; they now use design tokens. Group card titles, the "Thêm ảnh bìa" button, the group assistant cards, the login demo card, the call overlay and the 404 button no longer lose their text on the dark theme.
- Web primary buttons now use one accent colour and one pill radius everywhere (they mixed accent and black fills with six different radii); selected chips and tabs use the accent consistently, and page titles share one size instead of 48 px serif, 26 px serif and 22 px sans.
- Web wording now says "nhóm" everywhere instead of mixing it with "Workspace" and "Knowledge Space"; Knowledge Studio labels are in Vietnamese sentence case, and emoji used as icons were replaced with Material Symbols.
- Web secondary and icon buttons now share the same pill radius as primary buttons (about 70 buttons used fifteen different radii from 4 px to 16 px), segmented toggles and tab bars are fully rounded, and the Work Chat composer uses round send and attach buttons like the AI assistant.
- Bảng tin, Tin nhắn and Cài đặt tài khoản now share one `PageHeader`: the same 24 px title, subtitle and action buttons on the right, and the same page frame (`--page-max`, left-aligned), so the title no longer jumps when switching tabs. Bảng tin gained a title, and Tin nhắn moved its title and "new conversation" buttons out of the conversation panel.
- The group overview page (`/workspaces/:id/overview`) no longer uses inline styles or hard-coded colours: it shows the group's real document, member and post counts instead of fixed marketing text, names roles in Vietnamese instead of `OWNER`/`VIEWER`, and stays readable on the dark theme.
- The group Members list shows each member's display name with the email beneath it, instead of only the email.
- The pending-document card in a group's Files tab no longer reserves 260 px of empty height, and the create-post dialog keeps its footer buttons pinned while the form scrolls.
- The Admin group table labelled shared groups as "Riêng tư"; it now shows all three visibility levels, and both Admin tables report load and action errors instead of swallowing them.
- The `crypto.randomUUID` polyfill on plain-HTTP origins recursed into itself and overflowed the stack.
- The mobile group screen's Files tab drew the cover and tab bar 16 px narrower than the other tabs, because the horizontal padding sat on the whole list instead of on each card.
- Loading a group on mobile now shows a skeleton shaped like the screen with a working back button, instead of a lone grey card under unreadable light status-bar text; a network failure offers a retry, and a missing or forbidden group says so instead of always claiming "not found".
- The mobile "Chat mới" button no longer silently picks the first group when viewing all groups, the chat composer no longer shows non-functional microphone and waveform buttons, and opening an existing conversation no longer loads its messages twice.
- Mobile feed no longer shows hard-coded sample posts when the API fails, no longer toggles bookmarks only on the device, and no longer shows a fixed "3" badge on the Bảng tin tab; the "Bảng tin cộng đồng" header bar was removed.
- Opening a post from a group's post list on mobile pointed at a route that did not exist; it now opens the post detail screen.
- Removed the "Công khai" feed scope on web: the feed now reads only from the caller's own groups, and `GET /api/v1/feed?scope=ALL` from an old client falls back to the member scope instead of loading every public workspace in memory.
- Included the actual provider model in canonical live chat results so the UI can identify the model immediately.
- Preserved Markdown diagram fences when appending citations and instructed the assistant to produce source-backed Mermaid for diagram requests.
- Reduced Gemini structured-output schema complexity while keeping application-side answer and citation validation.
- Reloaded local service environment on each restart so provider configuration changes take effect.
- Qualified summary outbox SQL columns and increased the configurable Hive chat attempt budget while retaining Core's operation deadline and stream idle timeout.
- Routed the workspace Vector DB action through Core manifest repair, and added reauthorized summary citation locators with PDF page navigation on web.
- Flattened Chroma source filters and added bounded progressive over-fetch with strict source-version post-validation to address compatible query construction and filtered retrieval gaps.

All notable changes to this project will be documented in this file.

The format is based on Keep a Changelog, and this project adheres to Semantic Versioning after the first tagged release.

## [Unreleased]

- Restored Gemini as the primary generation provider with two-key rotation and bounded Hive fallback for typed transient failures, while preserving Adaptive RAG evidence and citation controls.

### Fixed

- The mobile Tệp screen reported every finished file as still waiting: its badge matched a `'COMPLETED'` status the Core API has never sent — it sends `PROCESSED` — so each ready document fell through to the default branch and read "Đang chờ". The `DocumentItem` type declared that phantom value too, and a test fixture had encoded it; both now carry the seven statuses the server actually sends. Correcting the type is what surfaced both call sites.
- Choosing a letter-avatar colour could never be stored: JPA wrote the enum's own name (`NAVY`) while `chk_users_avatar_color` from migration V24 admits only the lowercase keys, so every attempt failed the check constraint and the avatars fell back to the colour derived from the name everywhere. The column mapping now writes the form the column accepts; no migration and no data to rewrite, because the constraint had refused every uppercase value. Nothing in the test suite had covered the path.
- The group's member list reports `displayName`, `hasAvatar` and `avatarColor`, so the Thành viên tab draws a member's real picture instead of always a letter; the already-loaded user rows mean this costs no further query. `invitedById` is typed nullable on the client, matching what the Core API sends.
- The group's post list reports which posts the assistant has answered (`hasAiAnswer`), and a workspace reports its total post count (`postCount`) alongside the existing one-week count; a tab badge drawn from the weekly count read 0 for any group that had simply been quiet. Both are batched one query per page.
- Removed two fields the web client's `DiscussionResponse` type declared but the Core API never sends. One of them, `isBookmarked`, is read by the post detail page's "Lưu" button, which therefore cannot reflect the real state; the field is now typed as optional so the gap is visible rather than implied.
- Wired the bounded question planner into per-facet document retrieval, merged ranked evidence while preserving source locators, checked facet coverage before generation, and expanded context only with current adjacent chunks from the same authorized document.
- Displayed retrieval coverage and web-availability warnings in web and mobile chat; EXPANDED requests remain document-grounded until an approved web-search provider can return separately cited results.
- Improved document-only RAG answers to address every part of the question with source-supported explanations instead of returning only chapter or slide titles; insufficient source detail is stated explicitly without external-knowledge fallback.
- Prevented high-similarity title-only chunks from passing definition Evidence Gate or appearing as supporting citations; definition answers now receive only substantive retrieved evidence.
- Updated Hive generation defaults to the official CDN V3 endpoint and the approved DeepSeek V4.1 Flash `-1017` model identifier.
- Aligned Hive DeepSeek requests with `max_completion_tokens` and added actionable client messages for incompatible requests and paused/underfunded organizations.
- Preserved actual generation model attribution through private RAG responses and distinguished provider transport failures from completed evidence refusals.
- Propagated private stream cancellation through compaction and generation without cancelling durable operations on a public subscriber disconnect.
- Reconnected AI chat messages, processing steps, answer content and action buttons to their existing styles; restored the message avatars and responsive action layout.
- Unified full-screen session, lazy-route and workspace loading into one persistent indicator so phase transitions update the message without restarting the loading animation.
- Simplified the full-screen loading screen by removing rotating square frames and logo bobbing while preserving the static brand mark and loading dots.
- Reconnected the AI chat composer and admin controls/tables to their component styles so they no longer render as browser-default form elements.
- Mobile development now rejects incomplete API origins and derives the Core API host from Expo's reachable host when no valid URL is configured; the web session-verification state now has a branded responsive loading screen.
- Added V46 to restore the nullable `direct_messages.read_at` column after V45 removed it, resolving Core API schema validation failures without defaults, backfills, or read-receipt loss.
- Added V49 to drop `direct_messages.read_at` once more. V46 restored the column for an entity that still mapped it; the merge that brought V46 together with ADR-023 left a column and a partial index nothing reads, because read state is the per-participant watermark `conversation_participants.last_read_at`. V46 stays on the classpath, since Flyway refuses a history entry it cannot resolve on a database that already applied it.

### Changed

- The AI assistant chat screen follows `main`: the contextual composer, the session-status strip, the workspace-wide summary source and the knowledge-mode switch replace this branch's own take on the same screen, including the conversation-history panel it had added. Everything outside that screen keeps this branch's paper-and-ink palette, so the chat screen is the one place still carrying `main`'s literal colours.
- Workspace settings keeps this branch's URL-addressable tabs and its invite/member panels inside `main`'s rebuilt page shell, because a screen that tells an owner to change a setting has to be able to land them on it.
- The group's file list keeps this branch's row layout and gains `main`'s explicit delete confirmation: removing a file now names it in a modal and disables every delete button while one removal is in flight, instead of asking through `confirm()`.
- The mobile group screen was rebuilt to its mockup: a cover band carrying the group's name, counts, a back button and an overflow menu, a full-width way into the assistant, and four tabs — Bài viết, Tệp, Thành viên, Giới thiệu — that all stay inside the screen. It previously showed a statistics card and three cards linking out, so Tệp lived on a separate screen and Thành viên and Giới thiệu did not exist on mobile at all. Lịch sử hội thoại and deleting the group moved into the overflow menu, where leaving is what a menu is for.
- The mobile app reads a group's members and its posts, which it previously could not: both endpoints were missing from its API layer. The posts tab reuses the same card the global feed draws, which now also marks a pinned post and says when the group's assistant has answered.
- The group's Tệp tab was rebuilt to its mockup: the heading now says how many of the files the assistant can actually read, the upload area states what it takes in a sentence, and each row carries the file's kind beside its name, its size, and its state in product language — "Sẵn sàng cho AI" and "Đang xử lý" rather than "Vector DB Ready" and "Tách Vector...". Rows whose name another file shares say so, since nothing else told them apart. Paging appears only when there is more than one page.
- The group's Thành viên tab became a list of members with their pictures, their role named in Vietnamese and the viewer's own row marked, replacing a table that printed `OWNER`/`VIEWER` and reported failures through `alert()`.
- The group's Giới thiệu tab follows its mockup: the assistant card is the page's inverse rather than a pale tint, its "RAG" badge is gone, and an empty description now invites the owner to write the first one instead of only stating that there is none.
- The group page was rebuilt to its mockup: a taller cover band, counts beside the Bài viết, Tệp and Thành viên tabs, and a right-hand rail carrying the group's assistant and its members. The Bài viết tab now puts search and "Tạo bài viết" on one row, offers the post kinds as chips and the two orderings as one Mới|Nổi bật control, and marks the posts the group's assistant has already answered.
- The mobile Workspace tab's greeting band carries new artwork, and the navigator header above it ("Không gian làm việc") is hidden for that tab: the band already states the brand, the date and the greeting, and it is drawn to sit under the status bar. The floating bottom tab bar is unchanged.
- The mobile Account tab was rebuilt to its mockup: a dark header band carrying the screen title, then Profile, Appearance and Security cards. The profile card now edits the display name, uploads or removes the avatar picture and picks one of the six letter-avatar colours the Core API accepts, reaching the same endpoints the web settings page does. The floating bottom tab bar is unchanged; the navigator header is hidden for this tab only, because the band carries the title itself. The dark theme option is shown but says plainly that it is not available yet, since the mobile app has no dark palette.
- Workspace cards now show a photograph of what the group is about, one per topic in the Core API vocabulary, instead of an abstract picture dealt from the group id; groups with no topic keep the abstract set.
- The mobile app reads a workspace's topics, which it previously ignored, so a group looks the same on a phone as it does in the browser.
- Upgraded the mobile app to Expo SDK 58 (React Native 0.88.1, React 19.3.0) so it opens in the current Expo Go on iOS, where Apple serves only the latest build; see ADR-0006.
- Pinned a single `react-native` resolution for the workspace, ending a duplicate 0.86.3/0.88.1 tree that made third-party component types disagree with application code.
- Aligned the monorepo on React 19.3.0, the version Expo SDK 58 pins, moving the web frontend up from 19.2.7; a split React/React DOM resolution was breaking the web app at startup.
- Declared the ESLint toolchain in the mobile workspace, which previously relied on the frontend's copies being hoisted to the repository root.
- Migrated the mobile test suite to the asynchronous React Native Testing Library v14 API, and the tab bar to expo-router 58's `emitter`/`navigateToTab` props.
- Made the disabled-AI workspace notice a persistent, high-contrast banner below the chat header, with an owner link directly to AI & privacy settings and an explanation of cloud data processing.
- Kept the canonical readiness status at `NOT READY` until two-machine evidence is merged.
- Aligned the JWT public-key example with `JWT_PUBLIC_KEY_LOCATION` and removed speculative JWT/refresh-token variables from the active environment contract.
- Hardened the Windows Maven Wrapper path handling for non-symlink Maven homes.
- Clarified reviewed manifest/lockfile usage per ecosystem and cross-review ownership.
- Reorganized all seven thesis document groups under `docs/thesis` without changing their group names.
- Published durable product specifications under `docs/specifications` and current security debt under `docs/security`.
- Moved backups, generated thesis HTML, archived documents and AI-local temporary artifacts into the Git-ignored `.local-archive` area without permanent deletion.
- Kept the product `.pipeline` unchanged and local-only; repository-reorganization evidence uses a separate ignored artifact area.

### Added

- Group conversations in Work Chat: a group of up to fifty people, named, with an owner who adds and removes members and hands the group on when they leave. Everyone added must be someone you could already message one-to-one, so a group cannot become a way around that rule. Read state became a per-person watermark, so a
  conversation reports an unread count rather than a flag on each message (ADR-023).
- Files in Work Chat: a message may carry up to five images or documents (PNG, JPEG, WebP, GIF, PDF, DOCX, TXT) totalling 20 MiB, sent together with its text in one request. Images render inline in the bubble; everything else is a download. Chat files stay private to the conversation and never enter a workspace's document library (ADR-022).
- Added bounded contextual retrieval for explicit follow-up questions while preserving the original question for generation and applying the same authorized-document filter.
- Added lossless, locator-homogeneous text chunks with versioned metadata and heading-aware embeddings that keep cited source text unchanged.
- Made configured Chroma connection/query failures return operational errors instead of silently producing empty evidence through an ephemeral fallback.
- Made evaluation draft generation fail explicitly when its Chroma corpus is unavailable instead of producing cases from empty evidence.
- Hive DeepSeek generation adapter using the existing HTTPX dependency, bounded SSE parsing, explicit provider configuration and manual Gemini rollback.
- PostgreSQL-backed AI admission states and ADMIN controls for draining active requests before provider cutover; prepared V40 migration requires separate application approval.
- Provider-aware diagnostics, nullable token usage, friendly Hive/maintenance errors and a controlled generation key probe.
- MIT License naming Nguyễn Thanh Hiệp and Hoàng Phi Hùng as copyright holders.
- Contribution workflow for the two-person cross-review model.
- Required dependency audit policy with an explicit scoped `SEC-DEBT-001` exception.
- Approved monorepo scaffold plan for React, Spring Boot and FastAPI.
- Code quality, security, test and CI foundations.
- Phase 2 design and TASK-013 approval checkpoint.
- Core API request ID filter, typed errors and RFC 7807 global error boundary.
- Core API MVC tests for validation, authorization, request ID and safe internal errors.

### Security

- Environment-only secrets and private AI/data service boundaries.
- Structured error logs retain request context and sanitized stack traces without exception messages.
- ChromaDB Critical finding remains deferred as SEC-DEBT-001; its scoped exception permits read-only Cloud-client retrieval tests only. Self-host changes, dependency/configuration changes and production release remain blocked.
