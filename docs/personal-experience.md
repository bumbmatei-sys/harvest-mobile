# Free personal account: screens and interactions

The personal account is the member experience for people joining communities, learning from courses, using resources, keeping notes, reading Scripture and attending events. `/free` opens this experience directly. The profile menu can switch back to the ministry workspace.

## Shared layout

- Preserve the approved compact 398 × 804 phone shell, with responsive support down to 320px.
- Primary section pills stay in the header, with text only. Global search stays at the top right.
- Secondary icon pills start at the left, immediately above the main navigation. They size to their content and scroll horizontally when needed.
- The 44px creation button shares that secondary row on eligible main screens. Its chooser uses two columns of colored icon pills.
- The navigation container stays transparent around its floating pills; page content extends behind it, with enough bottom padding to reveal the last item.
- Detail, creation, course, conversation and community screens hide global creation. Focused screens use their own back, save or completion actions.
- Holding a bottom navigation item opens only its primary sections. Communities are reached from Home rather than a separate global bottom tab.

## Main navigation

| Bottom tab | Primary sections | Secondary sections |
| --- | --- | --- |
| Home | Overview; Communities | Dashboard, Activity; Yours, Discover |
| Discover | Browse | All, Communities, Courses, Products |
| Library | Your library | Learning, Notes, Resources, Downloads |
| Bible | Scripture | Read, Plans, Bookmarks |
| Events | Gatherings | Upcoming, Past |

## Screen coverage

### Home and account

Home starts with the member's joined community shortcuts, followed by continue-learning progress, a daily Scripture entry, notification previews, personal quick actions and the next event. Activity combines saved notes, learning progress and memberships with category filters.

The profile menu opens profile editing, purchases, saved items, notifications, preferences and help. Profile forms validate name and email. Preferences expose notification switches, digest frequency, privacy, messaging permissions, language, timezone, password and device management. Purchases contain receipts, access links, membership/session links and a refund-request form with confirmation. Help includes expandable answers and a validated support form with a saved notification confirmation.

### Discovery and product access

Discover supports search, saved items, content categories, price/topic filters and sorting. Product pages include creator details, Overview, Curriculum or Included, Reviews, access information and contextual purchase/open-access actions. Creator pages support following and browsing their community and resources.

Checkout uses one step per screen: order and discount code, payment method, then review and terms. Completion adds the item to the member's access and purchase history. Existing coaching, workshop and membership access screens remain available from that purchase.

### Learning, notes and files

Learning includes progress summaries, course filters, saved courses, expandable lesson previews and course details. Course screens contain curriculum, information and resources. Lesson screens support reading, video/audio presentation controls, transcript navigation, saved lessons, previous/next navigation, completion, notes and a finished-course screen. Course progress updates the Home summary.

Notes include search, folders, pinning, sorting, creation/editing, simple formatting, preview, draft recovery, moving, export and confirmed deletion. Lesson, Scripture and event reflections are collected in the same Notes library with their source context.

Resources have file previews, metadata, course links, export and save-offline controls. Downloads support searching, filtering, management and removal; removing an offline copy retains its Library resource.

### Scripture

The reader includes passage selection, translation information, reading size, themes and verse selection. Verse actions offer highlights, bookmarks, personal reflections, sharing/copying and local export. The supplied reading content uses KJV excerpts from John 1 and Psalm 23.

Reading plans include discovery, overview, starting/resuming, daily reading and completion progress. Saved Scripture includes searchable and filtered bookmarks, highlights and reflections, with links back into the passage and Notes library.

### Communities and conversations

Community discovery leads to preview, rules, joining and member-facing preferences. Joined communities open their own Chat, Forum, Events and Messages navigation. Membership controls include notification levels and leaving the community.

Channels and direct messages contain message lists, a composer, attachments, replies, mute, report/block controls and member profiles. Community posts support categories, creation, preview, attachments, likes, saved posts, details, comments, replies and own-post deletion.

### Events

Upcoming and past events support search and filters. Event details include hosts, attendees and contextual registration or replay actions. Registration uses participant details followed by review, with validation and an event pass. Members can cancel, manage reminders, export a calendar entry and write a private reflection. Past events expose replay controls and transcript navigation.

## Editable source and verification

All personal interface source lives in `src/harvest/personal-*.js` and `.css`; the Next.js app mounts the generated runtime through its typed React component. The preview generator uses these same files. Original module persistence positions are preserved, and personal state is appended, so existing ministry preview data can still be restored.

The focused UI tests cover membership and conversations, registration and cancellation, checkout and profile validation, course progress, notes and drafts, resources and downloads, Scripture annotations/plans, navigation visibility, long-press shortcuts and React mount cleanup. Run `npm test` and `npm run build` after editing. Generated files are build outputs and are not committed.
