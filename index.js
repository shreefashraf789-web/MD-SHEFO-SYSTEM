require('dotenv').config();
const fs = require('fs');
const path = require('path');
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  AttachmentBuilder,
  WebhookClient,
  MessageFlags,
  REST,
  Routes,
  Events,
  Partials,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
} = require('discord.js');

// ======================= الإعدادات =======================
const CONFIG = {
  TOKEN: process.env.TOKEN,
  CLIENT_ID: '1578019812301603027',
  GUILD_ID: '1547191618799411341',

  // الروم الصوتي اللي البوت يدخله تلقائي ويفضل فيه (يتغير من .env بالمتغير VOICE_CHANNEL_ID)
  AUTOJOIN_VOICE_CHANNEL_ID: process.env.VOICE_CHANNEL_ID || '1576700126506786897',
  // كل الرومات الصوتية الافتراضية (واحد لكل سيرفر). تقدر تزود من .env بالمتغير VOICE_CHANNEL_IDS مفصولة بفاصلة
  AUTOJOIN_VOICE_CHANNEL_IDS: [
    process.env.VOICE_CHANNEL_ID || '1576700126506786897',
    '1560385278898606100',
    ...String(process.env.VOICE_CHANNEL_IDS || '').split(/[,\s]+/),
  ].filter(Boolean),

  // السكريم
  SCRIM_CHANNEL_ID: '1569713048099495957',
  SCRIM_MENTION_ROLE_ID: '1561449005345669181',
  TIMER_DURATION_SECONDS: 8 * 60,
  UPDATE_INTERVAL_SECONDS: 1,
  WAITING_COLOR: 0xed4245,
  FINAL_COLOR: 0x57f287,

  ORG_NAME: 'NEGATIVExESPORTS',
  FEEDBACK_COLOR: 0x1e1f22,
  FEEDBACK_BANNER_URL:
    'https://cdn.discordapp.com/attachments/1560640114558894172/1574204397678755991/IMG_20261123_012532.jpg?ex=6b057457&is=6b0422d7&hm=95952e052b0ad0915dff0dcea8e42ca44d90aa637598891e2a06c90de61b139f&',

  MAP_BANNERS: {
    Erangel:
      'https://cdn.discordapp.com/attachments/1560640114558894172/1574054948839231649/image.webp?ex=6b044068&is=6b02eee8&hm=4ab7fbe34b5af43501ffb5bf9b9da37ffd3131144873443c6dc19183f4080545&',
    Miramar:
      'https://cdn.discordapp.com/attachments/1560640114558894172/1574061548278907030/image.png?ex=6b04468d&is=6b02f50d&hm=eb6a2cdc53f6f64402b655bd7ee927512c1152a0f96761f55710d080aafa7ebb&',
    Rondo:
      'https://cdn.discordapp.com/attachments/1560640114558894172/1574061556528980131/image-1.png?ex=6b04468f&is=6b02f50f&hm=d27f244298e4e6a628452c7249442c33db906505dc74f571f335aa7dadc79c68&',
  },
};

process.on('unhandledRejection', (err) => console.error('⚠️ Unhandled Rejection:', err));
process.on('uncaughtException', (err) => console.error('⚠️ Uncaught Exception:', err));

if (!CONFIG.TOKEN) {
  console.error('❌ TOKEN مش موجود في ملف .env');
  process.exit(1);
}

// ======================= التخزين (ملف JSON) =======================
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

let db = {};
try {
  db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
} catch {
  db = {};
}

function save() {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function guildData(guildId) {
  if (!db[guildId]) db[guildId] = {};
  const d = db[guildId];
  d.autophoto ??= {}; // { channelId: fileName }
  d.autoreply ??= { enabled: true, rules: [] }; // rules: [{trigger, reply}]
  d.roleReact ??= {}; // { roleId: emoji }
  d.repeat ??= {}; // { channelId: {deleteOriginal, deleteImage, manager} }
  d.tempRoles ??= []; // [{userId, roleId, expiresAt, fails}]
  d.warnings ??= {}; // { userId: [{reason, by, at}] }
  d.slots ??= []; // السلوتات: index 0 = سلوت 1 (دايمًا فاضي)، القيمة {team, captainId} أو null
  d.slotRules ??= { pins: {}, priorityTeams: [], priorityRoles: [] }; // pins: { اسم_مبسّط: {name, slot} }
  if (!d.slotRulesInit) {
    d.slotRules.pins[normTeam(CONFIG.ORG_NAME)] = { name: CONFIG.ORG_NAME, slot: 2 }; // تيم المنظمة دايمًا سلوت 2
    d.slotRulesInit = true;
  }
  d.slotRules.blockedRoles ??= []; // رولات مش بتتقبل في السلوتات
  d.slotRules.defaultLimit ??= 2; // عدد التسجيلات المسموح لكل واحد
  d.slotRules.roleLimits ??= {}; // { roleId: عدد }
  d.slotRules.acceptRoleId ??= null; // رول بيتدّى تلقائي للمقبول
  d.slotRules.fullMessage ??= null; // رسالة لما القايمة تكمل
  d.slotRules.logos ??= true; // عرض لوجو الفرق جنب الاسم (إيموجي خاص بالبوت)
  d.slotRules.fullAction ??= 'waitlist'; // لما القايمة تكمل: waitlist (يفضل مفتوح + انتظار) أو close (يقفل)
  d.slotRules.acceptEmoji ??= null; // رياكت على رسالة المقبول
  d.slotRules.fullEmoji ??= null; // رياكت على رسالة اللي يسجل بعد ما القايمة تكمل
  d.waitlist ??= []; // قايمة الانتظار (نفس شكل عناصر السلوتات)
  d.tickets ??= { panel: null, open: {}, counter: 0 };
  d.absences ??= {};
  d.autorole ??= { members: null, bots: null };
  d.antiraid ??= null;
  d.giveaways ??= {};
  d.stats ??= { days: {} };
  d.shortcuts ??= {}; // { كلمة: open|close|kick|ban }
  d.blacklist ??= []; // [{id, team, key, reason, until, ...}]
  d.scrimResults ??= { matches: {} }; // { "1": { rows: [{team, rank, kills}], at } }
  d.scrimScoring ??= { placement: [10, 6, 5, 4, 3, 2, 1, 1], kill: 1 };
  d.automod ??= {};
  {
    const am = d.automod;
    am.enabled ??= false; // الحماية مقفولة لحد ما تشغلها: /automod setup enabled:True
    am.spam ??= { enabled: true, messages: 5, seconds: 6, duplicates: 3, mentions: 5 };
    am.words ??= { enabled: true, list: [...DEFAULT_BAD_WORDS] };
    am.links ??= { mode: 'off', allow: [] };
    am.deleteMessage ??= true;
    am.resetHours ??= 24;
    am.logChannelId ??= null;
    am.exemptRoles ??= [];
    am.exemptChannels ??= [];
    am.strikes ??= {};
    am.ladder ??= DEFAULT_LADDER.map((x) => ({ ...x }));
  }
  d.slotRules.numberEmojis ??= { enabled: true, prefix: '', custom: {} };
  d.slotRules.fullPing ??= 'captains'; // منشن الليست لما تكمل: captains / everyone / off
  d.scheduled ??= []; // مواعيد فتح التسجيل [{id, at, channelId, message, roleId, clear}]
  d.dailyOpen ??= []; // فتح تسجيل يومي [{id, time:'HH:MM', channelId, message, roleId, clear, banner, bannerUrl, lastDate}]
  d.dailyClose ??= []; // قفل تسجيل يومي [{id, time:'HH:MM', message, banner, bannerUrl, lastDate}]
  d.slotSetup ??= null; // { channelId, max, listChannelId, listMessageId, deleteMessage }
  if (!d.slotsV2) {
    if (d.slots.length && d.slots[0]) d.slots.unshift(null); // سلوت 1 يفضل فاضي دايمًا
    d.slotsV2 = true;
  }
  d.feedback ??= null; // { channelId, webhookId, token }
  d.bannerColor ??= null; // لون إمبد صورة الفيدباك
  d.welcome ??= null; // { channelId, message }
  d.mutedRoleId ??= null;
  return d;
}

// ======================= أدوات مساعدة =======================
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates, // عشان الموسيقى والدخول التلقائي للروم الصوتي
  ],
  // عشان نعرف لما رسالة قديمة تتمسح (حتى لو مش متخزنة في الكاش)
  partials: [Partials.Message, Partials.Channel],
});

// رسايل البوت نفسه هو اللي مسحها (عشان ما نحسبهاش تسجيل اتمسح)
const botDeleted = new Set();
async function botDelete(message) {
  botDeleted.add(message.id);
  setTimeout(() => botDeleted.delete(message.id), 60000);
  await message.delete().catch(() => botDeleted.delete(message.id));
}

const orgLabel = (guild) => `${guild.name} SCRIMS`;

const P = PermissionFlagsBits;
const textTypes = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

function parseIds(str) {
  return [...new Set(String(str || '').match(/\d{17,20}/g) || [])].slice(0, 50);
}

function formatMMSS(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function formatNow() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function isValidUrl(url) {
  try {
    const u = new URL(String(url).trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

// هل المنفذ (صاحب الأمر) أعلى رتبة من العضو الهدف؟
function canActOn(i, target) {
  if (target.id === i.guild.ownerId) return false;
  if (i.user.id === i.guild.ownerId) return true;
  return i.member.roles.highest.position > target.roles.highest.position;
}

async function getMember(i, user) {
  return i.guild.members.fetch(user.id).catch(() => null);
}

// ======================= تعريف الأوامر =======================
const channelOpt = (o, desc, required = true) =>
  o.setName('channel').setDescription(desc).addChannelTypes(...textTypes).setRequired(required);

const commands = [
  new SlashCommandBuilder()
    .setName('autophoto')
    .setDescription('إرسال صورة تلقائياً بعد كل رسالة في روم')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName('set')
        .setDescription('تفعيل إرسال صورة تلقائية في روم')
        .addChannelOption((o) => channelOpt(o, 'الروم'))
        .addAttachmentOption((o) => o.setName('image').setDescription('الصورة').setRequired(true))
        .addIntegerOption((o) =>
          o
            .setName('delay')
            .setDescription('تتبعت بعد كام ثانية من الرسالة (0 = فورًا)')
            .setMinValue(0)
            .setMaxValue(3600)
        )
        .addBooleanOption((o) =>
          o.setName('embed').setDescription('إرسال الصورة داخل embed')
        )
        .addBooleanOption((o) =>
          o.setName('reply').setDescription('True = ترد على الرسالة الأصلية، False = رسالة منفصلة (الافتراضي)')
        )
    )
    .addSubcommand((s) =>
      s
        .setName('off')
        .setDescription('إيقاف الصورة التلقائية في روم')
        .addChannelOption((o) => channelOpt(o, 'الروم'))
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('autoreply')
    .setDescription('إدارة الرد التلقائي وفتح/قفل القناة')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('إضافة رد تلقائي')
        .addStringOption((o) => o.setName('word').setDescription('الكلمة اللي البوت يرد عليها').setRequired(true))
        .addStringOption((o) => o.setName('reply').setDescription('الرد (اختياري)').setMaxLength(2000))
        .addAttachmentOption((o) => o.setName('image').setDescription('صورة تتبعت مع الرد (اختياري)'))
        .addBooleanOption((o) => o.setName('delete_original').setDescription('مسح الرسالة الأصلية'))
        .addStringOption((o) =>
          o
            .setName('channel_action')
            .setDescription('إجراء على القناة لما الكلمة تتكتب')
            .addChoices({ name: 'فتح القناة', value: 'unlock' }, { name: 'قفل القناة', value: 'lock' })
        )
    )
    .addSubcommand((s) =>
      s
        .setName('remove')
        .setDescription('حذف رد تلقائي')
        .addStringOption((o) => o.setName('word').setDescription('الكلمة').setRequired(true))
    )
    .addSubcommand((s) => s.setName('list').setDescription('عرض الردود التلقائية'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('repeat')
    .setDescription('تكرار أي رسالة تتبعت في روم معين')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName('set')
        .setDescription('تفعيل تكرار الرسايل في روم')
        .addChannelOption((o) => channelOpt(o, 'الروم'))
        .addBooleanOption((o) => o.setName('delete_original').setDescription('حذف الرسالة الأصلية'))
        .addBooleanOption((o) => o.setName('delete_image').setDescription('حذف الصورة المبعوتة مع الرسالة (ما تتكررش)'))
        .addBooleanOption((o) => o.setName('manager').setDescription('كتابة Manager ومنشن لصاحب الرسالة'))
    )
    .addSubcommand((s) =>
      s
        .setName('off')
        .setDescription('إيقاف التكرار في روم')
        .addChannelOption((o) => channelOpt(o, 'الروم'))
    )
    .addSubcommand((s) => s.setName('list').setDescription('عرض الرومات المفعّل فيها التكرار'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('إعطاء باند لعضو')
    .setDefaultMemberPermissions(P.BanMembers)
    .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('السبب'))
    .addIntegerOption((o) =>
      o.setName('delete_days').setDescription('مسح رسايل العضو من آخر كام يوم (0 إلى 7)').setMinValue(0).setMaxValue(7)
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('roomrole')
    .setDescription('رول استلام أيدي الروم: الكابتن يديها للاعبين من تيمه (بحد أقصى 2)')
    .addSubcommand((s) =>
      s
        .setName('give')
        .setDescription('(كابتن) طلب رول الأيدي للاعب من تيمك (بموافقة الستاف)')
        .addUserOption((o) => o.setName('member').setDescription('اللاعب').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('remove')
        .setDescription('(كابتن) سحب رول الأيدي من لاعب في تيمك')
        .addUserOption((o) => o.setName('member').setDescription('اللاعب').setRequired(true))
    )
    .addSubcommand((s) => s.setName('list').setDescription('عرض مين معاه الرول من كل تيم'))
    .addSubcommand((s) =>
      s
        .setName('setup')
        .setDescription('(إدارة) تحديد رول الأيدي')
        .addRoleOption((o) => o.setName('role').setDescription('الرول اللي بيتبعت فيها الأيدي').setRequired(true))
        .addChannelOption((o) => channelOpt(o, 'روم استقبال طلبات الستاف'))
        .addRoleOption((o) => o.setName('staff_role').setDescription('رول الستاف اللي يوافق (اختياري)'))
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('autoreact')
    .setDescription('بوت يحط ريأكشن أوتوماتيك على كل رسالة في روم معين')
    .addSubcommand((s) =>
      s
        .setName('set')
        .setDescription('إضافة ريأكشن لروم')
        .addChannelOption((o) => channelOpt(o, 'الروم'))
        .addStringOption((o) => o.setName('emoji').setDescription('الايموجي (ممكن أكتر من واحد بمسافة)').setRequired(true))
    )
    .addSubcommand((s) => s.setName('remove').setDescription('إزالة الريأكشن من روم').addChannelOption((o) => channelOpt(o, 'الروم')))
    .addSubcommand((s) => s.setName('list').setDescription('عرض الرومات'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('dispute')
    .setDescription('اعتراض على نتيجة أو نقاط تيمك (بيروح للستاف يراجعوه)')
    .addStringOption((o) => o.setName('team').setDescription('اسم تيمك').setRequired(true).setMaxLength(60))
    .addStringOption((o) => o.setName('issue').setDescription('المشكلة: اسم غلط، نقاط ناقصة، ترتيب غلط...').setRequired(true).setMaxLength(900))
    .addAttachmentOption((o) => o.setName('image').setDescription('صورة إثبات (اختياري)'))
    .addStringOption((o) => o.setName('match').setDescription('الماتش أو الروم (اختياري)').setMaxLength(100))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('tiktok')
    .setDescription('انشر فيديو تيك توك جديد في روم مع منشن ورسالة')
    .addStringOption((o) => o.setName('link').setDescription('رابط فيديو التيك توك').setRequired(true).setMaxLength(300))
    .addChannelOption((o) => channelOpt(o, 'الروم (الافتراضي الحالي)', false))
    .addStringOption((o) => o.setName('creator').setDescription('اسم صاحب الفيديو (اختياري)').setMaxLength(60))
    .addStringOption((o) => o.setName('message').setDescription('رسالة بدل الافتراضية (اختياري)').setMaxLength(500))
    .addRoleOption((o) => o.setName('mention_role').setDescription('رول للمنشن (الافتراضي @here)'))
    .addBooleanOption((o) => o.setName('no_mention').setDescription('من غير منشن'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('roster')
    .setDescription('لاعبين تيمك: تسجيل وعرض (للكابتن)')
    .addSubcommand((s) =>
      s
        .setName('set')
        .setDescription('سجل لاعبين تيمك (اسم أو ID لكل لاعب، مفصولين بفاصلة)')
        .addStringOption((o) => o.setName('players').setDescription('مثال: Ahmed 5123456, Ali 5987654').setRequired(true).setMaxLength(600))
    )
    .addSubcommand((s) =>
      s
        .setName('view')
        .setDescription('عرض لاعبين تيمك (الستاف يقدر يشوف أي تيم)')
        .addStringOption((o) => o.setName('team').setDescription('اسم التيم (للستاف بس)').setMaxLength(60))
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('myteam')
    .setDescription('اعرف سلوت تيمك ونقاطك ونتايجك')
    .toJSON(),

  new SlashCommandBuilder()
    .setName('checkin')
    .setDescription('تأكيد حضور التيمات قبل الاسكريم')
    .addSubcommand((s) =>
      s
        .setName('start')
        .setDescription('ابعت رسالة تأكيد حضور بزرار')
        .addIntegerOption((o) => o.setName('minutes').setDescription('مدة التأكيد بالدقائق (الافتراضي 30)').setMinValue(1).setMaxValue(240))
        .addChannelOption((o) => channelOpt(o, 'الروم (الافتراضي الحالي)', false))
    )
    .addSubcommand((s) => s.setName('status').setDescription('مين أكد ومين لسه'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('noshow')
    .setDescription('تسجيل غياب تيم عن اسكريم')
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('سجل غياب')
        .addStringOption((o) => o.setName('team').setDescription('اسم التيم').setRequired(true).setMaxLength(60))
    )
    .addSubcommand((s) =>
      s
        .setName('reset')
        .setDescription('تصفير غيابات تيم')
        .addStringOption((o) => o.setName('team').setDescription('اسم التيم').setRequired(true).setMaxLength(60))
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('history')
    .setDescription('أرشيف ماتشات الاسكريم المسجلة ونتايجها')
    .toJSON(),

  new SlashCommandBuilder()
    .setName('report')
    .setDescription('تبليغ عن لاعب مخالف أو غشاش')
    .addSubcommand((s) =>
      s
        .setName('send')
        .setDescription('ابعت تبليغ للستاف')
        .addStringOption((o) => o.setName('player').setDescription('اسم اللاعب أو الأيدي بتاعه').setRequired(true).setMaxLength(100))
        .addStringOption((o) => o.setName('reason').setDescription('سبب التبليغ').setRequired(true).setMaxLength(900))
        .addAttachmentOption((o) => o.setName('image').setDescription('صورة أو سكرين دليل (اختياري)'))
        .addStringOption((o) => o.setName('match').setDescription('الماتش أو الروم (اختياري)').setMaxLength(100))
    )
    .addSubcommand((s) =>
      s
        .setName('setup')
        .setDescription('(إدارة) تحديد روم التبليغات ورول الستاف')
        .addChannelOption((o) => channelOpt(o, 'روم استقبال التبليغات'))
        .addRoleOption((o) => o.setName('staff_role').setDescription('رول الستاف اللي يقدر يرد على التبليغات (اختياري)'))
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('feedback')
    .setDescription('إعداد أو إلغاء نظام الفيدباك')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName('set')
        .setDescription('تفعيل الفيدباك في روم')
        .addChannelOption((o) => channelOpt(o, 'روم الفيدباك'))
    )
    .addSubcommand((s) =>
      s
        .setName('banner')
        .setDescription('تغيير صورة ولون الإمبد اللي بيتبعت بعد كل فيدباك')
        .addAttachmentOption((o) => o.setName('image').setDescription('الصورة (اختياري)'))
        .addStringOption((o) =>
          o.setName('color').setDescription('لون الإمبد: كود مثل #ff0000 أو اسم (أحمر، أخضر، أزرق، ذهبي...)')
        )
    )
    .addSubcommand((s) => s.setName('off').setDescription('إلغاء نظام الفيدباك'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('giverole')
    .setDescription('إعطاء رول لعدة أشخاص بالمنشن')
    .setDefaultMemberPermissions(P.ManageRoles)
    .addRoleOption((o) => o.setName('role').setDescription('الرول').setRequired(true))
    .addStringOption((o) => o.setName('members').setDescription('منشن الأشخاص (أو الـ IDs)').setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('طرد عضو من السيرفر')
    .setDefaultMemberPermissions(P.KickMembers)
    .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('السبب'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('lock')
    .setDescription('قفل القناة الحالية أو المحددة')
    .setDefaultMemberPermissions(P.ManageChannels)
    .addChannelOption((o) => channelOpt(o, 'الروم (اختياري)', false))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('mute')
    .setDescription('إعطاء ميوت كتابي أو صوتي لعضو')
    .setDefaultMemberPermissions(P.MuteMembers)
    .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    .addStringOption((o) =>
      o
        .setName('type')
        .setDescription('نوع الميوت')
        .setRequired(true)
        .addChoices({ name: 'كتابي', value: 'text' }, { name: 'صوتي', value: 'voice' })
    )
    .addStringOption((o) => o.setName('reason').setDescription('السبب'))
    .addIntegerOption((o) =>
      o.setName('minutes').setDescription('مدة الميوت الكتابي بالدقائق (فاضي = دائم)').setMinValue(1).setMaxValue(10080)
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('removerole')
    .setDescription('إزالة رول من عدة أشخاص بالمنشن')
    .setDefaultMemberPermissions(P.ManageRoles)
    .addRoleOption((o) => o.setName('role').setDescription('الرول').setRequired(true))
    .addStringOption((o) => o.setName('members').setDescription('منشن الأشخاص (أو الـ IDs)').setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('temprole')
    .setDescription('إعطاء رول لمدة معينة لعدة أشخاص بالمنشن')
    .setDefaultMemberPermissions(P.ManageRoles)
    .addRoleOption((o) => o.setName('role').setDescription('الرول').setRequired(true))
    .addStringOption((o) => o.setName('members').setDescription('منشن الأشخاص (أو الـ IDs)').setRequired(true))
    .addIntegerOption((o) =>
      o.setName('duration').setDescription('المدة').setMinValue(1).setMaxValue(9999).setRequired(true)
    )
    .addStringOption((o) =>
      o
        .setName('unit')
        .setDescription('وحدة المدة')
        .setRequired(true)
        .addChoices(
          { name: 'دقائق', value: 'minutes' },
          { name: 'ساعات', value: 'hours' },
          { name: 'أيام', value: 'days' }
        )
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('warn')
    .setDescription('تحذير عضو (بيتسجل في سجل التحذيرات)')
    .setDefaultMemberPermissions(P.ModerateMembers)
    .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('السبب'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('عرض تحذيرات عضو')
    .setDefaultMemberPermissions(P.ModerateMembers)
    .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('clearwarnings')
    .setDescription('مسح كل تحذيرات عضو')
    .setDefaultMemberPermissions(P.ModerateMembers)
    .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('purge')
    .setDescription('مسح رسايل من الروم الحالي')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addIntegerOption((o) =>
      o.setName('amount').setDescription('عدد الرسايل (1 إلى 100)').setMinValue(1).setMaxValue(100).setRequired(true)
    )
    .addUserOption((o) => o.setName('member').setDescription('مسح رسايل عضو معين بس'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('تحديد وقت الانتظار بين الرسايل في روم (0 = إيقاف)')
    .setDefaultMemberPermissions(P.ManageChannels)
    .addIntegerOption((o) =>
      o.setName('seconds').setDescription('الثواني (0 إلى 21600)').setMinValue(0).setMaxValue(21600).setRequired(true)
    )
    .addChannelOption((o) => channelOpt(o, 'الروم (اختياري)', false))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('معلومات عن عضو')
    .addUserOption((o) => o.setName('member').setDescription('العضو (الافتراضي أنت)'))
    .toJSON(),

  new SlashCommandBuilder().setName('serverinfo').setDescription('معلومات عن السيرفر').toJSON(),

  new SlashCommandBuilder()
    .setName('announce')
    .setDescription('نشر إعلان في روم (إمبد) مع منشن اختياري')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addStringOption((o) => o.setName('message').setDescription('نص الإعلان (اكتب \\n لسطر جديد)').setRequired(true))
    .addChannelOption((o) => channelOpt(o, 'الروم (الافتراضي الروم الحالي)', false))
    .addRoleOption((o) => o.setName('mention_role').setDescription('رول يتعمله منشن مع الإعلان'))
    .addStringOption((o) => o.setName('image_url').setDescription('رابط صورة (اختياري)'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('scrimcancel')
    .setDescription('إلغاء آخر سكريم شغال دلوقتي')
    .setDefaultMemberPermissions(P.ManageMessages)
    .toJSON(),

  new SlashCommandBuilder()
    .setName('scrimdelay')
    .setDescription('تأجيل آخر سكريم شغال (زيادة وقت العداد)')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addIntegerOption((o) =>
      o.setName('minutes').setDescription('عدد الدقائق اللي هتتضاف').setMinValue(1).setMaxValue(120).setRequired(true)
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('slotlist')
    .setDescription('إدارة قايمة السلوتات (سلوت 1 دايمًا فاضي)')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('إضافة فريق')
        .addStringOption((o) => o.setName('team').setDescription('اسم الفريق').setRequired(true))
        .addUserOption((o) => o.setName('captain').setDescription('كابتن الفريق'))
        .addIntegerOption((o) =>
          o.setName('slot').setDescription('رقم السلوت (الافتراضي أول سلوت فاضي)').setMinValue(2).setMaxValue(50)
        )
    )
    .addSubcommand((s) =>
      s
        .setName('remove')
        .setDescription('حذف فريق برقم السلوت')
        .addIntegerOption((o) => o.setName('slot').setDescription('رقم السلوت').setMinValue(2).setMaxValue(50).setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('swap')
        .setDescription('تبديل مكان سلوتين (أو نقل فريق لسلوت فاضي)')
        .addIntegerOption((o) => o.setName('slot_a').setDescription('السلوت الأول').setMinValue(2).setMaxValue(50).setRequired(true))
        .addIntegerOption((o) => o.setName('slot_b').setDescription('السلوت التاني').setMinValue(2).setMaxValue(50).setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('waitremove')
        .setDescription('حذف فريق من قايمة الانتظار')
        .addIntegerOption((o) => o.setName('position').setDescription('ترتيبه في قايمة الانتظار').setMinValue(1).setMaxValue(500).setRequired(true))
    )
    .addSubcommand((s) => s.setName('list').setDescription('عرض قايمة السلوتات'))
    .addSubcommand((s) => s.setName('clear').setDescription('مسح القايمة كلها'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('slotsetup')
    .setDescription('إعدادات تسجيل السلوتات والأولويات')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName('set')
        .setDescription('تفعيل التسجيل في روم')
        .addChannelOption((o) => channelOpt(o, 'روم التسجيل'))
        .addIntegerOption((o) =>
          o.setName('max_slots').setDescription('آخر رقم سلوت (الافتراضي 25، وسلوت 1 فاضي)').setMinValue(2).setMaxValue(50)
        )
        .addChannelOption((o) =>
          o.setName('list_channel').setDescription('روم تتحدّث فيه قايمة السلوتات تلقائيًا').addChannelTypes(...textTypes)
        )
        .addBooleanOption((o) => o.setName('delete_message').setDescription('مسح رسالة التسجيل بعد ما البوت يرد'))
    )
    .addSubcommand((s) =>
      s
        .setName('pin')
        .setDescription('تثبيت فريق في سلوت معين دايمًا (لو سجّل)')
        .addStringOption((o) => o.setName('team').setDescription('اسم الفريق').setRequired(true))
        .addIntegerOption((o) => o.setName('slot').setDescription('رقم السلوت').setMinValue(2).setMaxValue(50).setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('unpin')
        .setDescription('إلغاء تثبيت فريق')
        .addStringOption((o) => o.setName('team').setDescription('اسم الفريق').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('priority_add')
        .setDescription('فريق أو رول ياخد أولوية في أول القايمة')
        .addStringOption((o) => o.setName('team').setDescription('اسم فريق'))
        .addRoleOption((o) => o.setName('role').setDescription('رول (أي حد معاه الرول يسجل بأولوية)'))
    )
    .addSubcommand((s) =>
      s
        .setName('priority_remove')
        .setDescription('إلغاء الأولوية عن فريق أو رول')
        .addStringOption((o) => o.setName('team').setDescription('اسم فريق'))
        .addRoleOption((o) => o.setName('role').setDescription('رول'))
    )
    .addSubcommand((s) =>
      s
        .setName('limit')
        .setDescription('عدد التسجيلات المسموح لكل عضو (الافتراضي 2)')
        .addIntegerOption((o) => o.setName('count').setDescription('العدد').setMinValue(1).setMaxValue(20).setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('limit_role')
        .setDescription('رول ياخد عدد تسجيلات مختلف')
        .addRoleOption((o) => o.setName('role').setDescription('الرول').setRequired(true))
        .addIntegerOption((o) => o.setName('count').setDescription('العدد').setMinValue(1).setMaxValue(20).setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('limit_role_remove')
        .setDescription('إلغاء عدد تسجيلات خاص برول')
        .addRoleOption((o) => o.setName('role').setDescription('الرول').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('blocked_add')
        .setDescription('رول مش بيتقبل في السلوتات')
        .addRoleOption((o) => o.setName('role').setDescription('الرول').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('blocked_remove')
        .setDescription('إلغاء رفض رول')
        .addRoleOption((o) => o.setName('role').setDescription('الرول').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('accept_role')
        .setDescription('رول بيتدّى تلقائي لأي حد يتقبل (فاضي = إلغاء)')
        .addRoleOption((o) => o.setName('role').setDescription('الرول'))
    )
    .addSubcommand((s) =>
      s
        .setName('full_message')
        .setDescription('رسالة تتبعت لما القايمة تكمل (فاضي = الافتراضية)')
        .addStringOption((o) => o.setName('message').setDescription('الرسالة (اكتب \\n لسطر جديد)'))
    )
    .addSubcommand((s) =>
      s
        .setName('full_ping')
        .setDescription('منشن بيتبعت مع الليست النهائية لما القايمة تكمل')
        .addStringOption((o) =>
          o
            .setName('mode')
            .setDescription('مين يتعمله منشن')
            .setRequired(true)
            .addChoices(
              { name: 'كباتن كل الفرق المسجلة', value: 'captains' },
              { name: '@everyone', value: 'everyone' },
              { name: 'من غير منشن', value: 'off' }
            )
        )
    )
    .addSubcommand((s) =>
      s
        .setName('number_emojis')
        .setDescription('رياكت برقم السلوت من إيموجيات الأرقام اللي في السيرفر')
        .addBooleanOption((o) => o.setName('enabled').setDescription('تشغيل أو إيقاف').setRequired(true))
        .addStringOption((o) => o.setName('prefix').setDescription('بادئة أسماء إيموجيات الأرقام (مثلًا n أو num_)، off لمسحها'))
    )
    .addSubcommand((s) =>
      s
        .setName('number_emoji')
        .setDescription('تحديد إيموجي مخصوص لرقم سلوت معين')
        .addIntegerOption((o) => o.setName('slot').setDescription('رقم السلوت').setMinValue(2).setMaxValue(50).setRequired(true))
        .addStringOption((o) => o.setName('emoji').setDescription('الإيموجي (off لمسحه)').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('on_full')
        .setDescription('لما القايمة تكمل: يقفل التسجيل ولا يفضل مفتوح بقايمة انتظار')
        .addStringOption((o) =>
          o
            .setName('action')
            .setDescription('الإجراء')
            .setRequired(true)
            .addChoices(
              { name: 'يفضل مفتوح + قايمة انتظار (اللي بعده يدخل لو حد مسح)', value: 'waitlist' },
              { name: 'يقفل التسجيل والروم ويبعت الرسالة', value: 'close' }
            )
        )
    )
    .addSubcommand((s) =>
      s
        .setName('emojis')
        .setDescription('رياكت على رسايل التسجيل: للمقبول، ولمن يسجل بعد اكتمال القايمة')
        .addStringOption((o) => o.setName('accepted').setDescription('إيموجي المقبول في سلوت (اكتب off لإلغائه)'))
        .addStringOption((o) => o.setName('full').setDescription('إيموجي اللي يسجل بعد ما القايمة تكمل (off لإلغائه)'))
    )
    .addSubcommand((s) =>
      s
        .setName('logos')
        .setDescription('إظهار لوجو الفرق جنب أسمائهم في القايمة')
        .addBooleanOption((o) => o.setName('enabled').setDescription('تشغيل أو إيقاف').setRequired(true))
    )
    .addSubcommand((s) => s.setName('off').setDescription('إيقاف التسجيل'))
    .addSubcommand((s) => s.setName('status').setDescription('عرض الإعدادات والأولويات'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('close')
    .setDescription('Close: قفل التسجيل وقفل روم التسجيل')
    .setDefaultMemberPermissions(P.ManageChannels)
    .addStringOption((o) => o.setName('message').setDescription('رسالة تتبعت في الروم قبل القفل (اختياري)'))
    .addAttachmentOption((o) => o.setName('banner').setDescription('بانر (صورة كبيرة) تظهر مع رسالة القفل (اختياري)'))
    .addStringOption((o) => o.setName('banner_url').setDescription('أو رابط صورة البانر (اختياري)'))
    .addStringOption((o) => o.setName('daily_time').setDescription('قفل التسجيل كل يوم الساعة HH:MM بتوقيت القاهرة (مثلًا 23:00)'))
    .addBooleanOption((o) => o.setName('daily_list').setDescription('اعرض القفل اليومي المتسجل'))
    .addBooleanOption((o) => o.setName('daily_cancel').setDescription('إلغاء القفل اليومي'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('open')
    .setDescription('Open: فتح التسجيل في روم (دلوقتي أو في وقت محدد) مع رسالة')
    .setDefaultMemberPermissions(P.ManageChannels)
    .addChannelOption((o) => channelOpt(o, 'روم التسجيل (الافتراضي روم /slotsetup)', false))
    .addStringOption((o) => o.setName('time').setDescription('الوقت بصيغة HH:MM (24 ساعة) بتوقيت البوت'))
    .addIntegerOption((o) =>
      o.setName('after_minutes').setDescription('أو بعد كام دقيقة من دلوقتي').setMinValue(1).setMaxValue(1440)
    )
    .addStringOption((o) => o.setName('message').setDescription('رسالة تتبعت لما التسجيل يتفتح (اكتب \\n لسطر جديد)'))
    .addRoleOption((o) => o.setName('mention_role').setDescription('رول يتعمله منشن مع الرسالة'))
    .addBooleanOption((o) => o.setName('clear').setDescription('مسح القايمة القديمة (الافتراضي أيوه)'))
    .addAttachmentOption((o) => o.setName('banner').setDescription('بانر (صورة كبيرة) تظهر مع رسالة فتح التسجيل (اختياري)'))
    .addStringOption((o) => o.setName('banner_url').setDescription('أو رابط صورة البانر (اختياري)'))
    .addStringOption((o) => o.setName('daily_time').setDescription('فتح التسجيل كل يوم الساعة HH:MM بتوقيت القاهرة (مثلًا 20:00)'))
    .addBooleanOption((o) => o.setName('daily_list').setDescription('اعرض مواعيد الفتح اليومي المتسجلة'))
    .addBooleanOption((o) => o.setName('daily_cancel').setDescription('إلغاء الفتح اليومي (للروم المحدد، أو الكل لو مفيش روم)'))
    .toJSON(),

  new SlashCommandBuilder().setName('ping').setDescription('اعرف البوت شغال ولا لأ وزمن الاستجابة').toJSON(),

  new SlashCommandBuilder()
    .setName('scrimresult')
    .setDescription('نشر نتيجة السكريم (أول 3 مراكز) بشكل مميز')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addStringOption((o) => o.setName('first').setDescription('المركز الأول (اسم الفريق)').setRequired(true))
    .addStringOption((o) => o.setName('second').setDescription('المركز التاني (اسم الفريق)').setRequired(true))
    .addStringOption((o) => o.setName('third').setDescription('المركز التالت (اسم الفريق)').setRequired(true))
    .addStringOption((o) => o.setName('first_pts').setDescription('نقاط المركز الأول (مثلًا 45)'))
    .addStringOption((o) => o.setName('second_pts').setDescription('نقاط المركز التاني'))
    .addStringOption((o) => o.setName('third_pts').setDescription('نقاط المركز التالت'))
    .addStringOption((o) => o.setName('mvp').setDescription('أفضل لاعب MVP (اختياري)'))
    .addIntegerOption((o) => o.setName('mvp_kills').setDescription('عدد كيلز الـ MVP').setMinValue(0).setMaxValue(200))
    .addStringOption((o) => o.setName('title').setDescription('عنوان النتيجة (الافتراضي SCRIM RESULTS)'))
    .addAttachmentOption((o) => o.setName('image').setDescription('صورة تظهر في النتيجة (تقدر تبعت GIF متحرك)'))
    .addStringOption((o) => o.setName('image_url').setDescription('أو رابط صورة'))
    .addChannelOption((o) => channelOpt(o, 'الروم (الافتراضي الروم الحالي)', false))
    .addRoleOption((o) => o.setName('mention_role').setDescription('رول يتعمله منشن'))
    .addBooleanOption((o) => o.setName('animate').setDescription('كشف النتيجة بالتدريج بحركة (الافتراضي أيوه)'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('move')
    .setDescription('نقل أكتر من عضو مع بعض من روم صوتي لروم صوتي')
    .setDefaultMemberPermissions(P.MoveMembers)
    .addChannelOption((o) =>
      o
        .setName('to')
        .setDescription('الروم الصوتي اللي هيتنقلوا له')
        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
        .setRequired(true)
    )
    .addChannelOption((o) =>
      o
        .setName('from')
        .setDescription('انقل كل اللي في الروم الصوتي ده')
        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
    )
    .addStringOption((o) => o.setName('members').setDescription('منشن الأعضاء اللي هيتنقلوا (أو الـ IDs)'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('نظام التيكيتات (زر لفتح تيكيت خاص مع فريق الدعم)')
    .addSubcommand((s) =>
      s
        .setName('setup')
        .setDescription('تجهيز لوحة التيكيتات في روم')
        .addChannelOption((o) => channelOpt(o, 'الروم اللي هتتحط فيه لوحة فتح التيكيت'))
        .addRoleOption((o) => o.setName('staff_role').setDescription('رول فريق الدعم').setRequired(true))
        .addChannelOption((o) =>
          o.setName('category').setDescription('كاتيجوري التيكيتات (اختياري)').addChannelTypes(ChannelType.GuildCategory)
        )
        .addChannelOption((o) => channelOpt(o, 'روم سجل التيكيتات المقفولة (اختياري)', false).setName('log_channel'))
        .addIntegerOption((o) =>
          o.setName('max_open').setDescription('أقصى تيكيتات مفتوحة للعضو (الافتراضي 1)').setMinValue(1).setMaxValue(10)
        )
        .addStringOption((o) => o.setName('title').setDescription('عنوان اللوحة'))
        .addStringOption((o) => o.setName('description').setDescription('نص اللوحة (اكتب \\n لسطر جديد)'))
        .addStringOption((o) => o.setName('button_label').setDescription('كلمة على الزر'))
        .addStringOption((o) => o.setName('welcome').setDescription('رسالة جوه التيكيت لما يتفتح'))
        .addAttachmentOption((o) => o.setName('banner').setDescription('بانر (صورة كبيرة) تظهر في إمبد لوحة التيكيت (اختياري)'))
        .addStringOption((o) => o.setName('banner_url').setDescription('أو رابط صورة البانر (اختياري)'))
    )
    .addSubcommand((s) =>
      s
        .setName('close')
        .setDescription('قفل التيكيت الحالي')
        .addStringOption((o) => o.setName('reason').setDescription('السبب'))
    )
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('إضافة عضو للتيكيت الحالي')
        .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('remove')
        .setDescription('إزالة عضو من التيكيت الحالي')
        .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('scrimblacklist')
    .setDescription('بلاك ليست لتيم من السكريمات (سبب + مدة + رول مؤقت)')
    .setDefaultMemberPermissions(P.ManageRoles)
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('إضافة تيم للبلاك ليست')
        .addStringOption((o) => o.setName('team').setDescription('اسم التيم').setRequired(true))
        .addStringOption((o) => o.setName('reason').setDescription('السبب').setRequired(true))
        .addIntegerOption((o) => o.setName('duration').setDescription('المدة').setMinValue(1).setMaxValue(9999).setRequired(true))
        .addStringOption((o) =>
          o
            .setName('unit')
            .setDescription('وحدة المدة')
            .setRequired(true)
            .addChoices({ name: 'دقائق', value: 'minutes' }, { name: 'ساعات', value: 'hours' }, { name: 'أيام', value: 'days' })
        )
        .addStringOption((o) => o.setName('members').setDescription('منشن أعضاء التيم (أو الـ IDs) عشان ياخدوا الرول'))
        .addRoleOption((o) => o.setName('role').setDescription('رول البلاك ليست (بيتشال لما المدة تخلص)'))
        .addChannelOption((o) => channelOpt(o, 'الروم اللي هيتنشر فيه الإمبد (الافتراضي الحالي)', false))
    )
    .addSubcommand((s) =>
      s
        .setName('remove')
        .setDescription('رفع البلاك ليست عن تيم قبل ما المدة تخلص')
        .addStringOption((o) => o.setName('team').setDescription('اسم التيم').setRequired(true))
    )
    .addSubcommand((s) => s.setName('list').setDescription('عرض التيمات في البلاك ليست'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('shortcut')
    .setDescription('اختصارات بالكتابة (كلمة تنفذ فتح/قفل التسجيل أو طرد/باند)')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('إضافة اختصار')
        .addStringOption((o) => o.setName('word').setDescription('الكلمة اللي هتكتبها (مثلًا o)').setRequired(true).setMaxLength(20))
        .addStringOption((o) =>
          o
            .setName('action')
            .setDescription('بتعمل إيه')
            .setRequired(true)
            .addChoices(
              { name: 'فتح التسجيل', value: 'open' },
              { name: 'قفل التسجيل', value: 'close' },
              { name: 'طرد عضو (الكلمة + منشن)', value: 'kick' },
              { name: 'باند عضو (الكلمة + منشن)', value: 'ban' },
              { name: 'ميوت عضو (الكلمة + منشن + دقائق اختياري)', value: 'mute' },
              { name: 'فك ميوت (الكلمة + منشن)', value: 'unmute' },
              { name: 'قفل الروم الحالي', value: 'lock' },
              { name: 'فتح الروم الحالي', value: 'unlock' },
              { name: 'مسح رسايل (الكلمة + العدد)', value: 'purge' }
            )
        )
    )
    .addSubcommand((s) =>
      s
        .setName('remove')
        .setDescription('حذف اختصار')
        .addStringOption((o) => o.setName('word').setDescription('الكلمة').setRequired(true))
    )
    .addSubcommand((s) => s.setName('list').setDescription('عرض الاختصارات'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('confirm')
    .setDescription('تأكيد جاهزية الكباتن قبل الماتش بزرار، ويطلعلك مين جاهز ومين لسه')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addIntegerOption((o) => o.setName('minutes').setDescription('مدة التأكيد بالدقائق').setRequired(true).setMinValue(1).setMaxValue(240))
    .addStringOption((o) => o.setName('message').setDescription('نص الرسالة (اختياري)').setMaxLength(500))
    .addChannelOption((o) => channelOpt(o, 'الروم اللي تتبعت فيه (الافتراضي الحالي)', false))
    .addBooleanOption((o) => o.setName('dm').setDescription('ابعت خاص لمن لم يؤكد عند انتهاء الوقت (الافتراضي: نعم)'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('afkcheck')
    .setDescription('نداء سريع للكباتن: اللي مردش في الوقت يتعمله منشن وخاص')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addIntegerOption((o) => o.setName('minutes').setDescription('مدة النداء بالدقائق (الافتراضي 2)').setMinValue(1).setMaxValue(30))
    .addChannelOption((o) => channelOpt(o, 'الروم اللي تتبعت فيه (الافتراضي الحالي)', false))
    .addBooleanOption((o) => o.setName('dm').setDescription('ابعت خاص للغايبين عند انتهاء الوقت (الافتراضي: نعم)'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('schedule')
    .setDescription('جدول البطولة أو السكريمات في إمبد واحد يتحدث لوحده')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('إضافة ماتش أو موعد')
        .addStringOption((o) => o.setName('time').setDescription('الوقت مثال 21:30').setRequired(true).setMaxLength(30))
        .addStringOption((o) => o.setName('label').setDescription('وصف الماتش مثال: الجيم الأول').setRequired(true).setMaxLength(150))
        .addStringOption((o) => o.setName('day').setDescription('اليوم أو التاريخ (اختياري)').setMaxLength(30))
    )
    .addSubcommand((s) =>
      s
        .setName('remove')
        .setDescription('حذف موعد بالرقم')
        .addIntegerOption((o) => o.setName('number').setDescription('رقم الموعد في الجدول').setRequired(true).setMinValue(1))
    )
    .addSubcommand((s) =>
      s
        .setName('title')
        .setDescription('تغيير عنوان الجدول')
        .addStringOption((o) => o.setName('text').setDescription('العنوان').setRequired(true).setMaxLength(100))
    )
    .addSubcommand((s) =>
      s
        .setName('post')
        .setDescription('نشر الجدول (لو منشور قبل كده يتحدث مكانه)')
        .addChannelOption((o) => channelOpt(o, 'الروم (الافتراضي الحالي)', false))
    )
    .addSubcommand((s) => s.setName('clear').setDescription('مسح كل المواعيد'))
    .toJSON(),

  new SlashCommandBuilder().setName('servers').setDescription('(للمالك بس) السيرفرات اللي البوت فيها + لينكات الدعوة').addStringOption((o) => o.setName('server').setDescription('اسم أو ID سيرفر عشان تشوف أعضاؤه')).toJSON(),

  new SlashCommandBuilder()
    .setName('autorole')
    .setDescription('رول أوتوماتيك لأي حد يدخل السيرفر (للأعضاء وللبوتات)')
    .setDefaultMemberPermissions(P.ManageRoles)
    .addSubcommand((s) =>
      s
        .setName('set')
        .setDescription('تحديد الرول')
        .addStringOption((o) =>
          o.setName('type').setDescription('لمين؟').setRequired(true).addChoices({ name: 'الأعضاء', value: 'members' }, { name: 'البوتات', value: 'bots' })
        )
        .addRoleOption((o) => o.setName('role').setDescription('الرول').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('off')
        .setDescription('إيقاف الأوتو رول')
        .addStringOption((o) =>
          o.setName('type').setDescription('لمين؟').setRequired(true).addChoices({ name: 'الأعضاء', value: 'members' }, { name: 'البوتات', value: 'bots' })
        )
    )
    .addSubcommand((s) => s.setName('list').setDescription('عرض الإعدادات الحالية'))
    .addSubcommand((s) => s.setName('apply').setDescription('إعطاء الرولات للي موجودين فعلًا في السيرفر (اللي ناقصهم)'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('antiraid')
    .setDescription('حماية من الحسابات الجديدة والدخول الجماعي المفاجئ')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName('set')
        .setDescription('تفعيل/تعديل الحماية')
        .addIntegerOption((o) => o.setName('min_age_days').setDescription('أقل عمر للحساب بالأيام (0 = بلا فحص)').setMinValue(0).setMaxValue(365))
        .addIntegerOption((o) => o.setName('join_limit').setDescription('أقصى عدد دخول في المدة (0 = بلا فحص)').setMinValue(0).setMaxValue(100))
        .addIntegerOption((o) => o.setName('join_window').setDescription('المدة بالثواني للعدد ده (الافتراضي 30)').setMinValue(5).setMaxValue(600))
        .addStringOption((o) =>
          o.setName('action').setDescription('يعمل إيه (الافتراضي كيك)').addChoices({ name: 'كيك', value: 'kick' }, { name: 'بان', value: 'ban' })
        )
        .addChannelOption((o) => channelOpt(o, 'روم التنبيهات (اختياري)', false))
    )
    .addSubcommand((s) => s.setName('off').setDescription('إيقاف الحماية'))
    .addSubcommand((s) => s.setName('status').setDescription('عرض الإعدادات'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('botrole')
    .setDescription('فحص رول البوت وصلاحياته (وإيه اللي فوقه ومش هيعرف يديه)')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addStringOption((o) => o.setName('server').setDescription('اسم أو ID سيرفر تاني (لمالك البوت بس)'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('scrimstats')
    .setDescription('إحصائيات تيم في السكريمات (ماتشات، متوسط المركز، كيلز، غيابات)')
    .addStringOption((o) => o.setName('team').setDescription('اسم التيم').setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('giveaway')
    .setDescription('جيف أواي بزرار')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName('start')
        .setDescription('بدء جيف أواي')
        .addStringOption((o) => o.setName('prize').setDescription('الجايزة').setRequired(true))
        .addIntegerOption((o) => o.setName('minutes').setDescription('المدة بالدقائق').setRequired(true).setMinValue(1).setMaxValue(10080))
        .addIntegerOption((o) => o.setName('winners').setDescription('عدد الفايزين (الافتراضي 1)').setMinValue(1).setMaxValue(20))
        .addChannelOption((o) => channelOpt(o, 'الروم (الافتراضي الحالي)', false))
    )
    .addSubcommand((s) =>
      s.setName('end').setDescription('إنهاء جيف أواي دلوقتي').addStringOption((o) => o.setName('message_id').setDescription('ID رسالة الجيف أواي').setRequired(true))
    )
    .toJSON(),

  new SlashCommandBuilder().setName('stats').setDescription('إحصائيات السيرفر').toJSON(),

  new SlashCommandBuilder()
    .setName('roomalert')
    .setDescription('تنبيهات الخاص لكباتن الفرق: قبل الماتش بدقايق + لما الأيدي ينزل')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addSubcommand((s) =>
      s
        .setName('set')
        .setDescription('جدولة تنبيه قبل بداية الماتش')
        .addStringOption((o) => o.setName('time').setDescription('وقت بداية الماتش بتوقيت القاهرة مثال 21:30').setRequired(true))
        .addIntegerOption((o) => o.setName('before').setDescription('التنبيه قبلها بكام دقيقة (الافتراضي 5)').setMinValue(1).setMaxValue(120))
        .addStringOption((o) => o.setName('note').setDescription('جملة تتضاف في التنبيه (اختياري)'))
    )
    .addSubcommand((s) =>
      s
        .setName('id')
        .setDescription('ابعت تنبيه "الأيدي نزل" للكباتن دلوقتي')
        .addStringOption((o) => o.setName('roomid').setDescription('أيدي الغرفة (اختياري)'))
        .addStringOption((o) => o.setName('password').setDescription('الباسورد (اختياري)'))
        .addChannelOption((o) => channelOpt(o, 'الروم اللي نزل فيه الأيدي (اختياري)', false))
    )
    .addSubcommand((s) => s.setName('cancel').setDescription('إلغاء التنبيه المجدول'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('embed')
    .setDescription('ابعت إمبد بشكلك (عنوان، لون، صور، زرار لينك)')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addStringOption((o) => o.setName('title').setDescription('العنوان').setMaxLength(256))
    .addStringOption((o) => o.setName('description').setDescription('الوصف (اكتب \\n لسطر جديد)').setMaxLength(4000))
    .addStringOption((o) => o.setName('color').setDescription('اللون بالهيكس مثال ff0000 (الافتراضي أسود)'))
    .addAttachmentOption((o) => o.setName('image').setDescription('صورة كبيرة تحت الإمبد'))
    .addAttachmentOption((o) => o.setName('thumbnail').setDescription('صورة صغيرة فوق اليمين'))
    .addStringOption((o) => o.setName('footer').setDescription('نص أسفل الإمبد').setMaxLength(2000))
    .addStringOption((o) => o.setName('button_label').setDescription('اسم زرار اللينك'))
    .addStringOption((o) => o.setName('button_url').setDescription('لينك الزرار (https://...)'))
    .addChannelOption((o) => channelOpt(o, 'الروم (الافتراضي الحالي)', false))
    .addRoleOption((o) => o.setName('mention_role').setDescription('رول يتعمله منشن'))
    .toJSON(),

  new SlashCommandBuilder().setName('help').setDescription('قايمة كل أوامر البوت').toJSON(),

  new SlashCommandBuilder()
    .setName('avatar')
    .setDescription('عرض صورة بروفايل عضو بحجم كبير')
    .addUserOption((o) => o.setName('member').setDescription('العضو (الافتراضي أنت)'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('nick')
    .setDescription('تغيير اسم عضو في السيرفر (فاضي = رجوعه للأصلي)')
    .setDefaultMemberPermissions(P.ManageNicknames)
    .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    .addStringOption((o) => o.setName('nickname').setDescription('الاسم الجديد'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('lockdown')
    .setDescription('قفل أو فتح كل الرومات الكتابية مرة واحدة (للطوارئ)')
    .setDefaultMemberPermissions(P.ManageChannels)
    .addStringOption((o) =>
      o
        .setName('action')
        .setDescription('الإجراء')
        .setRequired(true)
        .addChoices({ name: 'قفل الكل', value: 'lock' }, { name: 'فتح الكل', value: 'unlock' })
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('poll')
    .setDescription('عمل تصويت بإمبد ورياكشنات (من 2 لـ 5 اختيارات)')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addStringOption((o) => o.setName('question').setDescription('السؤال').setRequired(true))
    .addStringOption((o) => o.setName('option1').setDescription('الاختيار 1').setRequired(true))
    .addStringOption((o) => o.setName('option2').setDescription('الاختيار 2').setRequired(true))
    .addStringOption((o) => o.setName('option3').setDescription('الاختيار 3'))
    .addStringOption((o) => o.setName('option4').setDescription('الاختيار 4'))
    .addStringOption((o) => o.setName('option5').setDescription('الاختيار 5'))
    .addChannelOption((o) => channelOpt(o, 'الروم (الافتراضي الحالي)', false))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('slotlock')
    .setDescription('قفل أو فتح سلوت (محدش يتحط فيه)')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addIntegerOption((o) => o.setName('slot').setDescription('رقم السلوت').setMinValue(2).setMaxValue(50).setRequired(true))
    .addBooleanOption((o) => o.setName('unlock').setDescription('اختار نعم عشان تفتحه'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('slotcount')
    .setDescription('عدد السلوتات: المشغول والفاضي والمقفول وقايمة الانتظار')
    .setDefaultMemberPermissions(P.ManageMessages)
    .toJSON(),

  new SlashCommandBuilder()
    .setName('slotping')
    .setDescription('منشن لكباتن كل الفرق المسجلة مع رسالة (مثلًا: ادخلوا الروم)')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addStringOption((o) => o.setName('message').setDescription('الرسالة (اكتب \\n لسطر جديد)').setRequired(true))
    .addBooleanOption((o) => o.setName('include_waiting').setDescription('يشمل قايمة الانتظار كمان'))
    .addChannelOption((o) => channelOpt(o, 'الروم (الافتراضي الحالي)', false))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('slotexport')
    .setDescription('قايمة السلوتات كنص عادي تنسخه وتبعته في أي مكان')
    .setDefaultMemberPermissions(P.ManageMessages)
    .toJSON(),

  new SlashCommandBuilder()
    .setName('inrole')
    .setDescription('عرض الأعضاء اللي معاهم رول معين')
    .setDefaultMemberPermissions(P.ManageRoles)
    .addRoleOption((o) => o.setName('role').setDescription('الرول').setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('disconnect')
    .setDescription('فصل أعضاء من الرومات الصوتية')
    .setDefaultMemberPermissions(P.MoveMembers)
    .addChannelOption((o) =>
      o
        .setName('from')
        .setDescription('افصل كل اللي في الروم الصوتي ده')
        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
    )
    .addStringOption((o) => o.setName('members').setDescription('منشن الأعضاء (أو الـ IDs)'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('say')
    .setDescription('البوت يكتب رسالة في روم (من غير ما يعمل منشن لحد)')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addStringOption((o) => o.setName('message').setDescription('الرسالة (اختياري، اكتب \\n لسطر جديد)'))
    .addAttachmentOption((o) => o.setName('image').setDescription('صورة تتبعت (اختياري)'))
    .addStringOption((o) => o.setName('image_url').setDescription('أو رابط صورة (اختياري)'))
    .addBooleanOption((o) => o.setName('embed').setDescription('الصورة/الرسالة تتبعت في إمبد؟ (الافتراضي: لا، صورة عادية)'))
    .addChannelOption((o) => channelOpt(o, 'الروم (الافتراضي الحالي)', false))
    .addStringOption((o) => o.setName('reply_to').setDescription('ID رسالة يرد عليها (اختياري)'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('backup')
    .setDescription('نسخة احتياطية من كل إعدادات البوت (ملف JSON)')
    .setDefaultMemberPermissions(P.Administrator)
    .toJSON(),

  new SlashCommandBuilder()
    .setName('restore')
    .setDescription('استرجاع إعدادات البوت من ملف نسخة احتياطية')
    .setDefaultMemberPermissions(P.Administrator)
    .addAttachmentOption((o) => o.setName('file').setDescription('ملف الـ backup (JSON)').setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('calc')
    .setDescription('حساب نتايج السكريم من اسكرينات النتيجة (الذكاء الاصطناعي بيقراها)')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('ابعت لحد 8 اسكرينات للماتش وهو يقرا المراكز والكيلز ويحسب النقط')
        .addIntegerOption((o) => o.setName('match').setDescription('رقم الماتش').setMinValue(1).setMaxValue(30).setRequired(true))
        .addAttachmentOption((o) => o.setName('image1').setDescription('اسكرين النتيجة').setRequired(true))
        .addAttachmentOption((o) => o.setName('image2').setDescription('اسكرين تاني لنفس الماتش (لو القايمة طويلة)'))
        .addAttachmentOption((o) => o.setName('image3').setDescription('اسكرين تالت'))
        .addAttachmentOption((o) => o.setName('image4').setDescription('اسكرين رابع'))
        .addAttachmentOption((o) => o.setName('image5').setDescription('اسكرين خامس'))
        .addAttachmentOption((o) => o.setName('image6').setDescription('اسكرين سادس'))
        .addAttachmentOption((o) => o.setName('image7').setDescription('اسكرين سابع'))
        .addAttachmentOption((o) => o.setName('image8').setDescription('اسكرين تامن'))
    )
    .addSubcommand((s) =>
      s
        .setName('fix')
        .setDescription('تصليح غلط في قراءة ماتش (ترتيب أو كيلز أو حذف فريق)')
        .addIntegerOption((o) => o.setName('match').setDescription('رقم الماتش').setMinValue(1).setMaxValue(30).setRequired(true))
        .addStringOption((o) => o.setName('team').setDescription('اسم الفريق').setRequired(true))
        .addIntegerOption((o) => o.setName('rank').setDescription('الترتيب الصحيح').setMinValue(1).setMaxValue(99))
        .addIntegerOption((o) => o.setName('kills').setDescription('الكيلز الصحيحة').setMinValue(0).setMaxValue(99))
        .addBooleanOption((o) => o.setName('delete').setDescription('حذف الفريق من الماتش'))
        .addBooleanOption((o) => o.setName('counted').setDescription('احسب نقط الفريق (نعم) أو لا تحسبها (لا) غصب عن فحص التوحيد'))
    )
    .addSubcommand((s) =>
      s
        .setName('show')
        .setDescription('نشر الترتيب النهائي (مجموع كل الماتشات) بإمبد منظم')
        .addStringOption((o) => o.setName('title').setDescription('عنوان النتيجة'))
        .addIntegerOption((o) => o.setName('top').setDescription('عدد الفرق المعروضة (الافتراضي 25)').setMinValue(1).setMaxValue(25))
        .addChannelOption((o) => channelOpt(o, 'الروم (الافتراضي الحالي)', false))
        .addRoleOption((o) => o.setName('mention_role').setDescription('رول يتعمله منشن'))
        .addAttachmentOption((o) => o.setName('image').setDescription('صورة تظهر في النتيجة'))
    )
    .addSubcommand((s) => s.setName('list').setDescription('عرض الماتشات المتسجلة ونظام النقط'))
    .addSubcommand((s) =>
      s
        .setName('setup')
        .setDescription('نظام النقط: نقط كل مركز ونقطة الكيل')
        .addStringOption((o) => o.setName('placement').setDescription('نقط المراكز بالترتيب، مثلًا 10,6,5,4,3,2,1,1'))
        .addIntegerOption((o) => o.setName('kill').setDescription('نقطة كل كيل').setMinValue(0).setMaxValue(10))
    )
    .addSubcommand((s) =>
      s
        .setName('reset')
        .setDescription('مسح ماتش واحد أو كل الماتشات')
        .addIntegerOption((o) => o.setName('match').setDescription('رقم الماتش (فاضي = مسح الكل)').setMinValue(1).setMaxValue(30))
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('automod')
    .setDescription('حماية تلقائية: سبام وشتايم ولينكات مع عقوبات تصاعدية')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName('setup')
        .setDescription('تشغيل الحماية وضبط أنواعها')
        .addBooleanOption((o) => o.setName('enabled').setDescription('تشغيل أو إيقاف الحماية كلها'))
        .addBooleanOption((o) => o.setName('spam').setDescription('منع السبام (رسايل سريعة/مكررة/منشن جماعي)'))
        .addBooleanOption((o) => o.setName('words').setDescription('منع الشتايم والألفاظ الممنوعة'))
        .addStringOption((o) =>
          o
            .setName('links')
            .setDescription('اللينكات')
            .addChoices(
              { name: 'مسموحة', value: 'off' },
              { name: 'منع دعوات ديسكورد بس', value: 'invites' },
              { name: 'منع كل اللينكات', value: 'all' }
            )
        )
        .addIntegerOption((o) => o.setName('spam_messages').setDescription('عدد الرسايل اللي يعتبر سبام (الافتراضي 5)').setMinValue(3).setMaxValue(20))
        .addIntegerOption((o) => o.setName('spam_seconds').setDescription('في كام ثانية (الافتراضي 6)').setMinValue(2).setMaxValue(30))
        .addBooleanOption((o) => o.setName('delete_message').setDescription('مسح الرسالة المخالفة (الافتراضي أيوه)'))
        .addIntegerOption((o) => o.setName('reset_hours').setDescription('تصفير المخالفات بعد كام ساعة (الافتراضي 24)').setMinValue(1).setMaxValue(720))
    )
    .addSubcommand((s) => s.setName('status').setDescription('عرض إعدادات الحماية والعقوبات'))
    .addSubcommand((s) =>
      s
        .setName('word_add')
        .setDescription('إضافة كلمة أو جملة ممنوعة')
        .addStringOption((o) => o.setName('word').setDescription('الكلمة').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('word_remove')
        .setDescription('حذف كلمة من الممنوعات')
        .addStringOption((o) => o.setName('word').setDescription('الكلمة').setRequired(true))
    )
    .addSubcommand((s) => s.setName('word_list').setDescription('عرض الكلمات الممنوعة (مخفية بسبويلر)'))
    .addSubcommand((s) => s.setName('word_reset').setDescription('الرجوع لقايمة الكلمات الافتراضية'))
    .addSubcommand((s) =>
      s
        .setName('link_allow')
        .setDescription('السماح بدومين معين لما اللينكات ممنوعة')
        .addStringOption((o) => o.setName('domain').setDescription('مثلًا youtube.com').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('link_unallow')
        .setDescription('إلغاء السماح بدومين')
        .addStringOption((o) => o.setName('domain').setDescription('الدومين').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('exempt')
        .setDescription('استثناء رول أو روم من الحماية')
        .addStringOption((o) =>
          o
            .setName('action')
            .setDescription('إضافة أو إزالة')
            .setRequired(true)
            .addChoices({ name: 'إضافة استثناء', value: 'add' }, { name: 'إزالة استثناء', value: 'remove' })
        )
        .addRoleOption((o) => o.setName('role').setDescription('الرول'))
        .addChannelOption((o) => channelOpt(o, 'الروم', false))
    )
    .addSubcommand((s) =>
      s
        .setName('penalty')
        .setDescription('تحديد عقوبة رقم مخالفة معين')
        .addIntegerOption((o) => o.setName('strike').setDescription('رقم المخالفة').setMinValue(1).setMaxValue(20).setRequired(true))
        .addStringOption((o) =>
          o
            .setName('action')
            .setDescription('العقوبة')
            .setRequired(true)
            .addChoices(
              { name: 'تحذير فقط', value: 'warn' },
              { name: 'تايم أوت', value: 'timeout' },
              { name: 'طرد', value: 'kick' },
              { name: 'باند', value: 'ban' }
            )
        )
        .addIntegerOption((o) => o.setName('minutes').setDescription('مدة التايم أوت بالدقائق').setMinValue(1).setMaxValue(40320))
    )
    .addSubcommand((s) => s.setName('penalty_reset').setDescription('الرجوع للعقوبات الافتراضية'))
    .addSubcommand((s) =>
      s
        .setName('strikes')
        .setDescription('عرض مخالفات عضو')
        .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('clear_strikes')
        .setDescription('تصفير مخالفات عضو')
        .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('log_channel')
        .setDescription('روم بيتبعت فيه لوج كل مخالفة (فاضي = إيقاف)')
        .addChannelOption((o) => channelOpt(o, 'الروم', false))
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('role_react')
    .setDescription('تحديد رياكت تلقائي لرولات معينة')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('أي حد معاه الرول، البوت يعمل رياكت على رسايله')
        .addRoleOption((o) => o.setName('role').setDescription('الرول').setRequired(true))
        .addStringOption((o) => o.setName('emoji').setDescription('الإيموجي').setRequired(true))
        .addIntegerOption((o) =>
          o.setName('count').setDescription('يعمل رياكت على أول كام رسالة بس').setMinValue(1).setMaxValue(100000)
        )
        .addStringOption((o) =>
          o.setName('after_emoji').setDescription('بعد العدد ده يغيّر الرياكت للإيموجي ده (فاضي = يبطّل رياكت)')
        )
        .addBooleanOption((o) => o.setName('per_member').setDescription('العدّ لكل عضو لوحده بدل العدد الإجمالي'))
        .addChannelOption((o) => channelOpt(o, 'يشتغل في الروم ده بس (فاضي = كل الرومات)', false))
    )
    .addSubcommand((s) =>
      s
        .setName('remove')
        .setDescription('حذف رياكت رول')
        .addRoleOption((o) => o.setName('role').setDescription('الرول').setRequired(true))
    )
    .addSubcommand((s) =>
      s
        .setName('reset')
        .setDescription('تصفير عدّاد الرياكت لرول')
        .addRoleOption((o) => o.setName('role').setDescription('الرول').setRequired(true))
    )
    .addSubcommand((s) => s.setName('list').setDescription('عرض الرولات المحددة'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('mapbanner')
    .setDescription('تحديد صورة البانر بتاعة ماب السكريم')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addStringOption((o) =>
      o
        .setName('map')
        .setDescription('الماب')
        .setRequired(true)
        .addChoices({ name: 'Erangel', value: 'Erangel' }, { name: 'Miramar', value: 'Miramar' }, { name: 'Rondo', value: 'Rondo' })
    )
    .addAttachmentOption((o) => o.setName('image').setDescription('الصورة').setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('scrim')
    .setDescription('تشغيل إعلان السكريم')
    .addStringOption((o) => o.setName('room').setDescription('Room Number').setRequired(true))
    .addStringOption((o) =>
      o
        .setName('map')
        .setDescription('الماب')
        .setRequired(true)
        .addChoices({ name: 'Erangel', value: 'Erangel' }, { name: 'Miramar', value: 'Miramar' }, { name: 'Rondo', value: 'Rondo' })
    )
    .addStringOption((o) => o.setName('room_id').setDescription('Room ID').setRequired(true))
    .addStringOption((o) => o.setName('password').setDescription('Room Password').setRequired(true))
    .addIntegerOption((o) =>
      o.setName('minutes').setDescription('مدة العداد بالدقائق (الافتراضي 8)').setMinValue(1).setMaxValue(120)
    )
    .addRoleOption((o) => o.setName('mention_role').setDescription('الرول اللي يتعمله منشن لما السكريم يبدأ'))
    .addStringOption((o) => o.setName('banner_url').setDescription('رابط صورة البانر (بدل صورة الماب)'))
    .addChannelOption((o) => channelOpt(o, 'الروم اللي يتبعت فيه الإعلان', false))
    .addStringOption((o) => o.setName('note').setDescription('ملاحظات إضافية (اختياري)'))
    .addBooleanOption((o) => o.setName('dm').setDescription('ابعت تنبيه خاص للكباتن إن الأيدي نزل (الافتراضي: نعم)'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('إعطاء تايم أوت لعضو بالدقائق')
    .setDefaultMemberPermissions(P.ModerateMembers)
    .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    .addIntegerOption((o) =>
      o.setName('minutes').setDescription('المدة بالدقائق').setMinValue(1).setMaxValue(40320).setRequired(true)
    )
    .addStringOption((o) => o.setName('reason').setDescription('السبب'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('unban')
    .setDescription('فك الباند عن عضو باستخدام ID')
    .setDefaultMemberPermissions(P.BanMembers)
    .addStringOption((o) => o.setName('id').setDescription('ID العضو').setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('فتح القناة الحالية أو المحددة')
    .setDefaultMemberPermissions(P.ManageChannels)
    .addChannelOption((o) => channelOpt(o, 'الروم (اختياري)', false))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('unmute')
    .setDescription('فك الميوت الكتابي أو الصوتي عن عضو')
    .setDefaultMemberPermissions(P.MuteMembers)
    .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    .addStringOption((o) =>
      o
        .setName('type')
        .setDescription('نوع الميوت')
        .setRequired(true)
        .addChoices({ name: 'كتابي', value: 'text' }, { name: 'صوتي', value: 'voice' })
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('فك التايم أوت عن عضو')
    .setDefaultMemberPermissions(P.ModerateMembers)
    .addUserOption((o) => o.setName('member').setDescription('العضو').setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('welcome')
    .setDescription('إعداد أو إلغاء رسائل الترحيب')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName('set')
        .setDescription('تفعيل رسالة الترحيب')
        .addChannelOption((o) => channelOpt(o, 'روم الترحيب'))
        .addStringOption((o) =>
          o.setName('message').setDescription('الرسالة. تقدر تستخدم {user} و {server} و {count} (اكتب \\n لسطر جديد)')
        )
        .addAttachmentOption((o) => o.setName('banner').setDescription('بانر (صورة) يظهر مع رسالة الترحيب'))
        .addStringOption((o) => o.setName('banner_url').setDescription('أو رابط صورة البانر'))
        .addBooleanOption((o) => o.setName('remove_banner').setDescription('حذف البانر الحالي'))
        .addBooleanOption((o) => o.setName('card').setDescription('كارت ترحيب لكل عضو جديد بصورته واسمه ورقمه (محتاج jimp)'))
    )
    .addSubcommand((s) => s.setName('test').setDescription('جرّب كارت الترحيب عليك انت'))
    .addSubcommand((s) => s.setName('off').setDescription('إلغاء رسائل الترحيب'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('play')
    .setDescription('تشغيل أغاني من يوتيوب في الروم الصوتي')
    .addSubcommand((s) =>
      s
        .setName('song')
        .setDescription('تشغيل أغنية (اسم أو لينك يوتيوب)')
        .addStringOption((o) => o.setName('query').setDescription('اسم الأغنية أو لينك يوتيوب').setRequired(true))
    )
    .toJSON(),
  new SlashCommandBuilder()
    .setName('join')
    .setDescription('البوت يدخل روم صوتي ويفضل فيه (لو سبت الروم فاضي يدخل روحك)')
    .setDefaultMemberPermissions(P.ManageChannels)
    .addChannelOption((o) =>
      o
        .setName('channel')
        .setDescription('الروم الصوتي (الافتراضي: الروم اللي انت فيه)')
        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
        .setRequired(false)
    )
    .toJSON(),
  new SlashCommandBuilder()
    .setName('draw')
    .setDescription('قرعة عشوائية: توزيع الفرق على جروبات (للبطولات)')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addStringOption((o) => o.setName('teams').setDescription('أسماء الفرق مفصولة بفاصلة أو سطر جديد').setRequired(true))
    .addIntegerOption((o) => o.setName('groups').setDescription('عدد الجروبات').setRequired(true).setMinValue(2).setMaxValue(16))
    .addChannelOption((o) => channelOpt(o, 'الروم (الافتراضي الحالي)', false))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('bracket')
    .setDescription('عمل شجرة بطولة (إقصائي) من قايمة فرق، مع تعامل تلقائي مع البايز')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addStringOption((o) => o.setName('teams').setDescription('أسماء الفرق مفصولة بفاصلة أو سطر جديد').setRequired(true))
    .addBooleanOption((o) => o.setName('shuffle').setDescription('ترتيب عشوائي (الافتراضي نعم). لو لأ: الترتيب زي ما كتبته'))
    .addChannelOption((o) => channelOpt(o, 'الروم (الافتراضي الحالي)', false))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('voicecheck')
    .setDescription('مين من كباتن الفرق المسجلة لسه مدخلش الروم الصوتي؟')
    .setDefaultMemberPermissions(P.ManageMessages)
    .addChannelOption((o) =>
      o.setName('channel').setDescription('الروم الصوتي (الافتراضي: الروم اللي انت فيه)').addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
    )
    .addBooleanOption((o) => o.setName('mention').setDescription('منشن الكباتن الغايبين في الروم الحالي'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('scrimremind')
    .setDescription('تذكير الفرق المسجلة قبل السكريم بـ 30 دقيقة')
    .setDefaultMemberPermissions(P.ManageChannels)
    .addSubcommand((s) =>
      s
        .setName('set')
        .setDescription('ضبط تذكير لسكريم')
        .addStringOption((o) => o.setName('time').setDescription('ميعاد السكريم HH:MM بتوقيت القاهرة (مثلًا 21:00)'))
        .addIntegerOption((o) => o.setName('after_minutes').setDescription('أو السكريم بعد كام دقيقة').setMinValue(1).setMaxValue(1440))
        .addBooleanOption((o) => o.setName('daily').setDescription('كرر كل يوم (مع time)'))
        .addIntegerOption((o) => o.setName('minutes_before').setDescription('التذكير قبل كام دقيقة (الافتراضي 30)').setMinValue(5).setMaxValue(180))
        .addStringOption((o) => o.setName('message').setDescription('رسالة إضافية (اكتب \\n لسطر جديد)'))
        .addChannelOption((o) => channelOpt(o, 'روم التذكير (الافتراضي روم التسجيل)', false))
    )
    .addSubcommand((s) => s.setName('list').setDescription('عرض التذكيرات المتسجلة'))
    .addSubcommand((s) => s.setName('cancel').setDescription('إلغاء كل التذكيرات'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('nextscrim')
    .setDescription('عد تنازلي لأقرب سكريم متسجل في /scrimremind')
    .toJSON(),

  new SlashCommandBuilder()
    .setName('team')
    .setDescription('البحث عن فريق في قايمة السلوتات (بالاسم أو الكابتن)')
    .addStringOption((o) => o.setName('name').setDescription('اسم الفريق (جزء من الاسم يكفي)'))
    .addUserOption((o) => o.setName('captain').setDescription('أو الكابتن'))
    .toJSON(),

  new SlashCommandBuilder()
    .setName('wwcd')
    .setDescription('🏆 إعلان التيم اللي خد الجيم (WWCD)')
    .addStringOption((o) => o.setName('team').setDescription('اسم التيم اللي كسب').setRequired(true).setAutocomplete(true))
    .addStringOption((o) =>
      o
        .setName('room')
        .setDescription('الماب')
        .setRequired(true)
        .addChoices(
          { name: 'Erangel', value: 'Erangel' },
          { name: 'Miramar', value: 'Miramar' },
          { name: 'Rondo', value: 'Rondo' },
          { name: 'Taego', value: 'Taego' },
          { name: 'Vikendi', value: 'Vikendi' },
          { name: 'Sanhok', value: 'Sanhok' },
          { name: 'Deston', value: 'Deston' },
          { name: 'Karakin', value: 'Karakin' },
          { name: 'Livik', value: 'Livik' }
        )
    )
    .addStringOption((o) => o.setName('mvp').setDescription('الـ MVP (اختياري)'))
    .addAttachmentOption((o) => o.setName('banner').setDescription('صورة البانر (اختياري)'))
    .toJSON(),
  new SlashCommandBuilder()
    .setName('wwcdauto')
    .setDescription('🤖 ابعت سكرينات الماتش والبوت يختار سكرين التوب 1 وينزل WWCD لوحده')
    .addStringOption((o) =>
      o.setName('room').setDescription('الماب').setRequired(true).addChoices(
        ...['Erangel', 'Miramar', 'Rondo', 'Taego', 'Vikendi', 'Sanhok', 'Deston', 'Karakin', 'Livik'].map((m) => ({ name: m, value: m }))
      )
    )
    .addAttachmentOption((o) => o.setName('image1').setDescription('سكرين 1').setRequired(true))
    .addAttachmentOption((o) => o.setName('image2').setDescription('سكرين 2'))
    .addAttachmentOption((o) => o.setName('image3').setDescription('سكرين 3'))
    .addAttachmentOption((o) => o.setName('image4').setDescription('سكرين 4'))
    .addAttachmentOption((o) => o.setName('image5').setDescription('سكرين 5'))
    .addAttachmentOption((o) => o.setName('image6').setDescription('سكرين 6'))
    .addStringOption((o) => o.setName('mvp').setDescription('الـ MVP (اختياري، لو فاضي البوت يقراه)'))
    .toJSON(),
  new SlashCommandBuilder()
    .setName('botavatar')
    .setDescription('🖼️ الأدمن يغيّر صورة البوت في السيرفر ده بس')
    .addAttachmentOption((o) => o.setName('image').setDescription('الصورة الجديدة'))
    .addBooleanOption((o) => o.setName('reset').setDescription('رجّع الصورة الأصلية'))
    .toJSON(),
  new SlashCommandBuilder()
    .setName('servericon')
    .setDescription('🖼️ يبعتلك صورة السيرفر بأعلى جودة عشان تحفظها')
    .toJSON(),
  new SlashCommandBuilder()
    .setName('wwcdemoji')
    .setDescription('تحديد الإيموجي اللي بيظهر جنب كل ماب في WWCD')
    .setDefaultMemberPermissions(P.ManageGuild)
    .addStringOption((o) =>
      o.setName('map').setDescription('الماب').setRequired(true).addChoices(
        { name: 'Erangel', value: 'Erangel' }, { name: 'Miramar', value: 'Miramar' }, { name: 'Rondo', value: 'Rondo' },
        { name: 'Taego', value: 'Taego' }, { name: 'Vikendi', value: 'Vikendi' }, { name: 'Sanhok', value: 'Sanhok' },
        { name: 'Deston', value: 'Deston' }, { name: 'Karakin', value: 'Karakin' }, { name: 'Livik', value: 'Livik' }
      )
    )
    .addStringOption((o) => o.setName('emoji').setDescription('الإيموجي (اكتب - لمسحه)').setRequired(true))
    .toJSON(),
];

// الأوامر المتاحة للمسجلين (الكباتن/اللاعبين). باقي الأوامر للأدمن بس.
const PUBLIC_COMMANDS = new Set(['roomrole', 'report', 'nextscrim', 'dispute', 'roster', 'myteam']);
for (const c of commands) c.default_member_permissions = PUBLIC_COMMANDS.has(c.name) ? null : String(PermissionFlagsBits.Administrator);


async function registerGuildCommands(rest, guildId) {
  try {
    // put بيستبدل كل أوامر السيرفر القديمة بالقايمة دي
    await rest.put(Routes.applicationGuildCommands(CONFIG.CLIENT_ID, guildId), { body: commands });
    return true;
  } catch (error) {
    console.error(`❌ خطأ أثناء تسجيل الأوامر في السيرفر ${guildId}:`, error.message);
    return false;
  }
}

async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(CONFIG.TOKEN);
  try {
    // مسح أي أوامر عامة (Global) قديمة، لأنها هي اللي بتخلّي نفس الأمر يظهر مرتين
    await rest.put(Routes.applicationCommands(CONFIG.CLIENT_ID), { body: [] });
    const ids = client.guilds.cache.size ? [...client.guilds.cache.keys()] : [CONFIG.GUILD_ID];
    let ok = 0;
    for (const id of ids) if (await registerGuildCommands(rest, id)) ok++;
    console.log(`✅ تم تسجيل ${commands.length} أمر بنجاح في ${ok} سيرفر.`);
  } catch (error) {
    console.error('❌ خطأ أثناء تسجيل الأوامر:', error);
  }
}

// ======================= الميوت الكتابي =======================
async function getMutedRole(guild) {
  const d = guildData(guild.id);
  let role = d.mutedRoleId ? guild.roles.cache.get(d.mutedRoleId) : null;
  if (role) return role;

  role = guild.roles.cache.find((r) => r.name === 'Muted');
  if (!role) {
    role = await guild.roles.create({ name: 'Muted', permissions: [], reason: 'Mute role' });
  }
  d.mutedRoleId = role.id;
  save();
  await applyMuteOverwrites(guild, role);
  return role;
}

async function applyMuteOverwrites(guild, role) {
  for (const ch of guild.channels.cache.values()) {
    if (!ch.permissionOverwrites) continue;
    await ch.permissionOverwrites
      .edit(role, {
        SendMessages: false,
        AddReactions: false,
        Speak: false,
        SendMessagesInThreads: false,
        CreatePublicThreads: false,
        CreatePrivateThreads: false,
      })
      .catch(() => null);
  }
}

// ======================= السكريم =======================
function resolveMapName(raw) {
  const v = String(raw || '').trim().toLowerCase();
  if (v === '1' || v === 'erangel') return 'Erangel';
  if (v === '2' || v === 'miramar') return 'Miramar';
  if (v === '3' || v === 'rondo') return 'Rondo';
  return String(raw || '').trim();
}

function buildScrimEmbed(o) {
  const fields = [
    { name: '🏠 Room', value: o.room },
    { name: '🗺️ Map', value: o.mapName },
    { name: '🕐 Time', value: `${o.minutes} min` },
    { name: '🆔 Room ID', value: o.roomId },
    { name: '🔑 Password', value: o.password },
  ];
  if (o.requirements) fields.push({ name: '📝 Note', value: o.requirements });
  fields.push({ name: '👤 ORG', value: o.organizerName });
  if (!o.isFinished && !o.cancelled) fields.push({ name: '\u200b', value: formatMMSS(o.remainingSec) });

  const embed = new EmbedBuilder()
    .setColor(o.cancelled ? 0x95a5a6 : o.isFinished ? CONFIG.FINAL_COLOR : CONFIG.WAITING_COLOR)
    .setAuthor({ name: `${o.guildName || CONFIG.ORG_NAME} SCRIMS` })
    .setTitle(o.cancelled ? '❌ SCRIM CANCELLED' : o.isFinished ? '✅ SCRIM STARTED' : '⏳ WAITING TIME')
    .addFields(fields)
    .setFooter({ text: `Requested by ${o.organizerName} • ${formatNow()}`, iconURL: o.avatarUrl });

  if (o.bannerUrl) embed.setImage(o.bannerUrl);
  return embed;
}

// ======================= تنفيذ الأوامر =======================
// يدعم الصيغة القديمة (اسم ملف بس) والجديدة
function normalizePhoto(v) {
  if (!v) return null;
  if (typeof v === 'string') return { file: v, delay: 0, embed: false, reply: false };
  return { file: v.file, delay: v.delay || 0, embed: !!v.embed, reply: !!v.reply };
}

async function sendAutoPhoto(message, entry) {
  const channel = message.channel;
  const filePath = path.join(DATA_DIR, entry.file);
  if (!fs.existsSync(filePath)) return;
  const name = path.basename(entry.file);
  const attachment = new AttachmentBuilder(filePath, { name });

  const payload = { files: [attachment] };
  if (entry.embed) {
    payload.embeds = [new EmbedBuilder().setColor(CONFIG.FEEDBACK_COLOR).setImage(`attachment://${name}`)];
  }

  if (entry.reply) {
    // لو الرسالة الأصلية اتمسحت، يبعت رسالة عادية
    await message
      .reply({ ...payload, allowedMentions: { repliedUser: false } })
      .catch(() => channel.send(payload).catch(() => null));
  } else {
    await channel.send(payload).catch(() => null);
  }
}

const handlers = {};

// السكريمات الشغالة دلوقتي (للإلغاء والتأجيل)
const activeScrims = new Map();

function latestScrim(guildId) {
  let found = null;
  for (const st of activeScrims.values()) if (st.guildId === guildId) found = st;
  return found;
}

handlers.scrim = async (i) => {
  const room = i.options.getString('room', true).trim();
  const mapName = resolveMapName(i.options.getString('map', true));
  const roomId = i.options.getString('room_id', true).trim();
  const password = i.options.getString('password', true).trim();
  const minutes = i.options.getInteger('minutes') ?? Math.round(CONFIG.TIMER_DURATION_SECONDS / 60);
  const durationSec = minutes * 60;
  const mentionRole = i.options.getRole('mention_role');
  const customBanner = (i.options.getString('banner_url') || '').trim();
  if (customBanner && !isValidUrl(customBanner)) return i.editReply('❌ رابط البانر غير صحيح.');

  const localBanner = customBanner ? null : getMapBanner(mapName);
  const data = {
    mapName,
    roomId,
    password,
    room,
    minutes,
    requirements: (i.options.getString('note') || '').trim(),
    bannerUrl: customBanner || (localBanner ? `attachment://${localBanner.name}` : CONFIG.MAP_BANNERS[mapName] || null),
    guildName: i.guild.name,
    organizerName: i.member?.displayName || i.user.username,
    avatarUrl: i.user.displayAvatarURL({ extension: 'png', size: 256 }),
  };
  // الرول الافتراضي بيتستخدم بس لو موجود في السيرفر ده
  const defaultRoleId = String(CONFIG.SCRIM_MENTION_ROLE_ID || '').trim();
  const roleId = mentionRole ? mentionRole.id : i.guild.roles.cache.has(defaultRoleId) ? defaultRoleId : '';

  // الروم: اللي اخترته في الأمر، وإلا روم السكريم الافتراضي، وإلا الروم الحالي
  const picked = i.options.getChannel('channel');
  let channel = picked
    ? await i.guild.channels.fetch(picked.id).catch(() => null)
    : await i.guild.channels.fetch(CONFIG.SCRIM_CHANNEL_ID).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    if (picked) return i.editReply('❌ تعذر الوصول إلى الروم المحدد.');
    channel = i.channel;
  }

  const endTime = Date.now() + durationSec * 1000;
  // المنشن بيتبعت مع الإعلان نفسه، وبيتكرر لما السكريم يبدأ
  const firstPayload = {
    content: roleId ? `<@&${roleId}>` : undefined,
    embeds: [buildScrimEmbed({ ...data, isFinished: false, remainingSec: durationSec })],
    allowedMentions: roleId ? { roles: [roleId] } : { parse: [] },
  };
  if (localBanner) firstPayload.files = [new AttachmentBuilder(localBanner.buf, { name: localBanner.name })];

  let sent;
  try {
    sent = await channel.send(firstPayload);
  } catch (e) {
    if (picked || channel.id === i.channelId) throw e;
    console.error('⚠️ تعذر الإرسال في روم السكريم المحدد، هيتم الإرسال هنا:', e.message);
    channel = i.channel;
    sent = await channel.send(firstPayload);
  }

  let dmNote = '';
  if (i.options.getBoolean('dm') !== false && guildData(i.guild.id).slots.some((t) => t && t.captainId)) {
    const r = await dmCaptains(i.guild, `🚨 **الأيدي نزل!**\nالماب: ${mapName} • روم ${room}\nشوفه هنا: ${sent.url}\nفريقك: {team}\nادخل دلوقتي.`).catch(() => null);
    if (r) dmNote = `\n📩 تنبيه الخاص اتبعت لـ ${r.ok} من ${r.total} كابتن${r.failed.length ? ` (الخاص مقفول عند: ${r.failed.join('، ')})` : ''}.`;
  }
  await i.editReply('✅ تم إرسال السكريم وبدء العداد (تحديث كل ثانية)!' + dmNote);

  const state = { guildId: i.guild.id, sent, data, endTime, done: false, timeoutId: null };
  activeScrims.set(sent.id, state);

  // لما العداد يخلص: بنعدّل نفس رسالة الإعلان ونحط المنشن فوق الإمبد
  const finish = async () => {
    state.done = true;
    activeScrims.delete(sent.id);
    await sent
      .edit({
        content: roleId ? `<@&${roleId}> 🟢 SCRIM STARTED !` : '🟢 SCRIM STARTED !',
        embeds: [buildScrimEmbed({ ...state.data, isFinished: true, remainingSec: 0 })],
        allowedMentions: roleId ? { roles: [roleId] } : { parse: [] },
      })
      .catch((e) => console.error('⚠️ تعذر تعديل رسالة السكريم:', e.message));
  };

  const tick = async () => {
    if (state.done) return;
    const remaining = Math.ceil((state.endTime - Date.now()) / 1000);
    if (remaining <= 0) return finish();

    await sent
      .edit({ embeds: [buildScrimEmbed({ ...state.data, isFinished: false, remainingSec: remaining })] })
      .catch(() => null);

    if (state.done) return;
    const msLeft = state.endTime - Date.now();
    state.timeoutId = setTimeout(tick, Math.max(250, Math.min(msLeft, CONFIG.UPDATE_INTERVAL_SECONDS * 1000)));
  };

  state.timeoutId = setTimeout(tick, CONFIG.UPDATE_INTERVAL_SECONDS * 1000);
};

const SCRIM_MAPS = ['Erangel', 'Miramar', 'Rondo'];

function mapBannerPath(mapName) {
  return path.join(DATA_DIR, `banner_${mapName}.bin`);
}

function getMapBanner(mapName) {
  if (!SCRIM_MAPS.includes(mapName)) return null;
  const file = mapBannerPath(mapName);
  if (!fs.existsSync(file)) return null;
  const buf = fs.readFileSync(file);
  const ext = detectImageExt(buf);
  if (!ext) return null;
  return { buf, name: `map_${mapName}.${ext}` };
}

handlers.mapbanner = async (i) => {
  const mapName = i.options.getString('map', true);
  const att = i.options.getAttachment('image', true);
  if (!att.contentType || !att.contentType.startsWith('image/')) return i.editReply('❌ لازم تبعت صورة.');
  fs.writeFileSync(mapBannerPath(mapName), await downloadImage(att.url));
  return i.editReply(`✅ تم حفظ بانر ${mapName}، وهيظهر في كل سكريم على الماب ده.`);
};

handlers.ban = async (i) => {
  const user = i.options.getUser('member', true);
  const reason = i.options.getString('reason') || 'بدون سبب';
  const m = await getMember(i, user);
  if (m) {
    if (!canActOn(i, m)) return i.editReply('❌ مقدرش أعمل باند للعضو ده (رتبته أعلى منك).');
    if (!m.bannable) return i.editReply('❌ رتبة البوت أقل من العضو ده أو ناقصه صلاحية.');
  }
  const days = i.options.getInteger('delete_days') ?? 0;
  await i.guild.members.ban(user.id, { reason: `${reason} | by ${i.user.tag}`, deleteMessageSeconds: days * 86400 });
  return i.editReply(`🔨 تم عمل باند لـ <@${user.id}>\nالسبب: ${reason}`);
};

handlers.unban = async (i) => {
  const id = i.options.getString('id', true).trim();
  if (!/^\d{17,20}$/.test(id)) return i.editReply('❌ الـ ID غير صحيح.');
  await i.guild.members.unban(id, `by ${i.user.tag}`);
  return i.editReply(`✅ تم فك الباند عن \`${id}\``);
};

handlers.kick = async (i) => {
  const user = i.options.getUser('member', true);
  const reason = i.options.getString('reason') || 'بدون سبب';
  const m = await getMember(i, user);
  if (!m) return i.editReply('❌ العضو مش موجود في السيرفر.');
  if (!canActOn(i, m)) return i.editReply('❌ مقدرش أطرد العضو ده (رتبته أعلى منك).');
  if (!m.kickable) return i.editReply('❌ رتبة البوت أقل من العضو ده أو ناقصه صلاحية.');
  await m.kick(`${reason} | by ${i.user.tag}`);
  return i.editReply(`👢 تم طرد <@${user.id}>\nالسبب: ${reason}`);
};

handlers.timeout = async (i) => {
  const user = i.options.getUser('member', true);
  const minutes = i.options.getInteger('minutes', true);
  const reason = i.options.getString('reason') || 'بدون سبب';
  const m = await getMember(i, user);
  if (!m) return i.editReply('❌ العضو مش موجود في السيرفر.');
  if (!canActOn(i, m)) return i.editReply('❌ مقدرش أدّي تايم أوت للعضو ده (رتبته أعلى منك).');
  if (!m.moderatable) return i.editReply('❌ رتبة البوت أقل من العضو ده أو ناقصه صلاحية.');
  await m.timeout(minutes * 60 * 1000, `${reason} | by ${i.user.tag}`);
  return i.editReply(`⏳ تم إعطاء تايم أوت لـ <@${user.id}> لمدة ${minutes} دقيقة.\nالسبب: ${reason}`);
};

handlers.untimeout = async (i) => {
  const user = i.options.getUser('member', true);
  const m = await getMember(i, user);
  if (!m) return i.editReply('❌ العضو مش موجود في السيرفر.');
  if (!m.moderatable) return i.editReply('❌ رتبة البوت أقل من العضو ده أو ناقصه صلاحية.');
  await m.timeout(null, `by ${i.user.tag}`);
  return i.editReply(`✅ تم فك التايم أوت عن <@${user.id}>`);
};

handlers.mute = async (i) => {
  const user = i.options.getUser('member', true);
  const type = i.options.getString('type', true);
  const reason = i.options.getString('reason') || 'بدون سبب';
  const m = await getMember(i, user);
  if (!m) return i.editReply('❌ العضو مش موجود في السيرفر.');
  if (!canActOn(i, m)) return i.editReply('❌ مقدرش أعمل ميوت للعضو ده (رتبته أعلى منك).');

  if (type === 'text') {
    const role = await getMutedRole(i.guild);
    await m.roles.add(role, `${reason} | by ${i.user.tag}`);

    const minutes = i.options.getInteger('minutes');
    const d = guildData(i.guild.id);
    const existing = d.tempRoles.find((t) => t.userId === user.id && t.roleId === role.id);
    let extra = '';
    if (minutes) {
      const expiresAt = Date.now() + minutes * 60 * 1000;
      if (existing) {
        existing.expiresAt = expiresAt;
        existing.fails = 0;
      } else {
        d.tempRoles.push({ userId: user.id, roleId: role.id, expiresAt, fails: 0 });
      }
      extra = `\nالمدة: ${minutes} دقيقة (<t:${Math.floor(expiresAt / 1000)}:R>)`;
    } else if (existing) {
      d.tempRoles = d.tempRoles.filter((t) => t !== existing); // بقى دائم
    }
    save();
    return i.editReply(`🔇 تم إعطاء ميوت كتابي لـ <@${user.id}>\nالسبب: ${reason}${extra}`);
  }

  if (!m.voice.channel) return i.editReply('❌ العضو مش داخل روم صوتي دلوقتي.');
  await m.voice.setMute(true, `${reason} | by ${i.user.tag}`);
  return i.editReply(`🔇 تم إعطاء ميوت صوتي لـ <@${user.id}>\nالسبب: ${reason}`);
};

handlers.unmute = async (i) => {
  const user = i.options.getUser('member', true);
  const type = i.options.getString('type', true);
  const m = await getMember(i, user);
  if (!m) return i.editReply('❌ العضو مش موجود في السيرفر.');

  if (type === 'text') {
    const d = guildData(i.guild.id);
    const roleId = d.mutedRoleId || i.guild.roles.cache.find((r) => r.name === 'Muted')?.id;
    if (!roleId || !m.roles.cache.has(roleId)) return i.editReply('❌ العضو ده مش متعمله ميوت كتابي.');
    await m.roles.remove(roleId, `by ${i.user.tag}`);
    d.tempRoles = d.tempRoles.filter((t) => !(t.userId === user.id && t.roleId === roleId));
    save();
    return i.editReply(`🔊 تم فك الميوت الكتابي عن <@${user.id}>`);
  }

  if (!m.voice.channel) return i.editReply('❌ العضو مش داخل روم صوتي دلوقتي.');
  await m.voice.setMute(false, `by ${i.user.tag}`);
  return i.editReply(`🔊 تم فك الميوت الصوتي عن <@${user.id}>`);
};

handlers.lock = async (i) => {
  const ch = i.options.getChannel('channel') || i.channel;
  await ch.permissionOverwrites.edit(i.guild.roles.everyone, { SendMessages: false });
  return i.editReply(`🔒 تم قفل <#${ch.id}>`);
};

handlers.unlock = async (i) => {
  const ch = i.options.getChannel('channel') || i.channel;
  await ch.permissionOverwrites.edit(i.guild.roles.everyone, { SendMessages: null });
  return i.editReply(`🔓 تم فتح <#${ch.id}>`);
};

async function changeRoles(i, mode) {
  const role = i.options.getRole('role', true);
  const ids = parseIds(i.options.getString('members', true));
  if (!ids.length) return i.editReply('❌ ما لقيتش أي منشن أو ID.');
  if (role.managed || role.id === i.guild.id) return i.editReply('❌ الرول ده مينفعش يتعدل يدويًا.');
  if (!role.editable) return i.editReply('❌ رتبة البوت أقل من الرول ده أو ناقصه صلاحية.');
  if (i.user.id !== i.guild.ownerId && role.position >= i.member.roles.highest.position) {
    return i.editReply('❌ الرول ده أعلى من رتبتك أو يساويها.');
  }

  let ok = 0;
  const failed = [];
  for (const id of ids) {
    const m = await i.guild.members.fetch(id).catch(() => null);
    if (!m) {
      failed.push(id);
      continue;
    }
    try {
      if (mode === 'add') await m.roles.add(role, `by ${i.user.tag}`);
      else await m.roles.remove(role, `by ${i.user.tag}`);
      ok++;
    } catch {
      failed.push(id);
    }
  }

  const verb = mode === 'add' ? 'إعطاء' : 'إزالة';
  let msg = `✅ تم ${verb} <@&${role.id}> ${mode === 'add' ? 'لـ' : 'من'} ${ok} عضو.`;
  if (failed.length) msg += `\n⚠️ فشل مع: ${failed.map((x) => `<@${x}>`).join(' ')}`;
  return i.editReply({ content: msg, allowedMentions: { parse: [] } });
}

const UNIT_MS = { minutes: 60 * 1000, hours: 60 * 60 * 1000, days: 24 * 60 * 60 * 1000 };
const UNIT_AR = { minutes: 'دقيقة', hours: 'ساعة', days: 'يوم' };

handlers.temprole = async (i) => {
  const role = i.options.getRole('role', true);
  const ids = parseIds(i.options.getString('members', true));
  const duration = i.options.getInteger('duration', true);
  const unit = i.options.getString('unit', true);
  const ms = duration * UNIT_MS[unit];

  if (!ids.length) return i.editReply('❌ ما لقيتش أي منشن أو ID.');
  if (ms > 365 * UNIT_MS.days) return i.editReply('❌ أقصى مدة 365 يوم.');
  if (role.managed || role.id === i.guild.id) return i.editReply('❌ الرول ده مينفعش يتعدل يدويًا.');
  if (!role.editable) return i.editReply('❌ رتبة البوت أقل من الرول ده أو ناقصه صلاحية.');
  if (i.user.id !== i.guild.ownerId && role.position >= i.member.roles.highest.position) {
    return i.editReply('❌ الرول ده أعلى من رتبتك أو يساويها.');
  }

  const d = guildData(i.guild.id);
  const expiresAt = Date.now() + ms;
  let ok = 0;
  const skipped = [];
  const failed = [];

  for (const id of ids) {
    const m = await i.guild.members.fetch(id).catch(() => null);
    if (!m) {
      failed.push(id);
      continue;
    }
    const existing = d.tempRoles.find((t) => t.userId === id && t.roleId === role.id);
    // لو معاه الرول بشكل دائم، منلمسوش (عشان ما نشيلوش منه بعدين)
    if (!existing && m.roles.cache.has(role.id)) {
      skipped.push(id);
      continue;
    }
    try {
      if (!m.roles.cache.has(role.id)) await m.roles.add(role, `رول مؤقت بواسطة ${i.user.tag}`);
      if (existing) {
        existing.expiresAt = expiresAt;
        existing.fails = 0;
      } else {
        d.tempRoles.push({ userId: id, roleId: role.id, expiresAt, fails: 0 });
      }
      ok++;
    } catch {
      failed.push(id);
    }
  }
  save();

  const unix = Math.floor(expiresAt / 1000);
  let msg = `⏳ تم إعطاء <@&${role.id}> لـ ${ok} عضو لمدة ${duration} ${UNIT_AR[unit]}.\nهيتشال <t:${unix}:R>`;
  if (skipped.length) msg += `\nℹ️ معاهم الرول بالفعل (اتجاهلوا): ${skipped.map((x) => `<@${x}>`).join(' ')}`;
  if (failed.length) msg += `\n⚠️ فشل مع: ${failed.map((x) => `<@${x}>`).join(' ')}`;
  return i.editReply({ content: msg, allowedMentions: { parse: [] } });
};

function cairoNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value])
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

let checkingScheduled = false;
async function checkScheduled() {
  if (checkingScheduled) return;
  checkingScheduled = true;
  try {
    const now = Date.now();
    const cairo = cairoNow();
    for (const [guildId, d] of Object.entries(db)) {
      if (Array.isArray(d.dailyOpen) && d.dailyOpen.length) {
        const g = client.guilds.cache.get(guildId);
        if (g) {
          for (const dj of d.dailyOpen) {
            if (dj.lastDate === cairo.date) continue;
            const [hh, mm] = dj.time.split(':').map(Number);
            const late = cairo.minutes - (hh * 60 + mm);
            if (late < 0) continue;
            dj.lastDate = cairo.date;
            save();
            if (late > 90) {
              console.log(`⏭️ فات ميعاد الفتح اليومي ${dj.time} (متأخر ${late} دقيقة)، هيتفتح بكره.`);
              continue;
            }
            console.log(`⏰ فتح التسجيل اليومي ${dj.time} في ${dj.channelId}`);
            await openRegistration(g, dj);
          }
        }
      }
      if (Array.isArray(d.dailyClose) && d.dailyClose.length) {
        const g2 = client.guilds.cache.get(guildId);
        if (g2) {
          for (const dc of d.dailyClose) {
            if (dc.lastDate === cairo.date) continue;
            const [hh, mm] = dc.time.split(':').map(Number);
            const late = cairo.minutes - (hh * 60 + mm);
            if (late < 0) continue;
            dc.lastDate = cairo.date;
            save();
            if (late > 90) {
              console.log(`⏭️ فات ميعاد القفل اليومي ${dc.time} (متأخر ${late} دقيقة)، هيتقفل بكره.`);
              continue;
            }
            if (!d.slotSetup) continue;
            console.log(`⏰ قفل التسجيل اليومي ${dc.time}`);
            await closeRegistration(g2, d, dc.message || null, dc);
          }
        }
      }
      if (!Array.isArray(d.scheduled) || !d.scheduled.length) continue;
      const guild = client.guilds.cache.get(guildId);
      if (!guild) continue;
      const due = d.scheduled.filter((j) => j.at <= now);
      if (!due.length) continue;
      d.scheduled = d.scheduled.filter((j) => j.at > now);
      save();
      for (const job of due) {
        await openRegistration(guild, job);
        if (job.banner) fs.rmSync(path.join(DATA_DIR, job.banner), { force: true });
      }
    }
  } catch (e) {
    console.error('⚠️ خطأ في المواعيد المجدولة:', e);
  } finally {
    checkingScheduled = false;
  }
}

let checkingTempRoles = false;
async function checkTempRoles() {
  if (checkingTempRoles) return;
  checkingTempRoles = true;
  try {
    const now = Date.now();
    let changed = false;
    for (const [guildId, d] of Object.entries(db)) {
      if (!Array.isArray(d.tempRoles) || !d.tempRoles.length) continue;
      const guild = client.guilds.cache.get(guildId);
      if (!guild) continue;

      const keep = [];
      for (const t of d.tempRoles) {
        if (t.expiresAt > now) {
          keep.push(t);
          continue;
        }
        let member;
        try {
          member = await guild.members.fetch(t.userId);
        } catch (e) {
          if (e.code === 10007) changed = true; // العضو سابق السيرفر
          else keep.push(t); // مشكلة مؤقتة، نحاول تاني
          continue;
        }
        try {
          if (member.roles.cache.has(t.roleId)) await member.roles.remove(t.roleId, 'انتهت مدة الرول المؤقت');
          changed = true;
        } catch (e) {
          console.error('⚠️ تعذر إزالة الرول المؤقت:', e.message);
          t.fails = (t.fails || 0) + 1;
          changed = true;
          if (t.fails < 5) keep.push(t);
        }
      }
      d.tempRoles = keep;
    }
    if (changed) save();
  } catch (e) {
    console.error('⚠️ خطأ في فحص الرولات المؤقتة:', e);
  } finally {
    checkingTempRoles = false;
  }
}

const MAX_SLOTS = 50;

handlers.warn = async (i) => {
  const user = i.options.getUser('member', true);
  const reason = i.options.getString('reason') || 'بدون سبب';
  const m = await getMember(i, user);
  if (!m) return i.editReply('❌ العضو مش موجود في السيرفر.');
  if (m.user.bot) return i.editReply('❌ مينفعش تحذّر بوت.');
  if (!canActOn(i, m)) return i.editReply('❌ مقدرش أحذّر العضو ده (رتبته أعلى منك).');

  const d = guildData(i.guild.id);
  d.warnings[user.id] ??= [];
  d.warnings[user.id].push({ reason, by: i.user.id, at: Date.now() });
  save();
  const n = d.warnings[user.id].length;

  await user
    .send(`⚠️ تم تحذيرك في **${i.guild.name}**\nالسبب: ${reason}\nعدد تحذيراتك: ${n}`)
    .catch(() => null);
  return i.editReply({
    content: `⚠️ تم تحذير <@${user.id}> (تحذير رقم ${n})\nالسبب: ${reason}`,
    allowedMentions: { parse: [] },
  });
};

handlers.warnings = async (i) => {
  const user = i.options.getUser('member', true);
  const list = guildData(i.guild.id).warnings[user.id] || [];
  if (!list.length) return i.editReply('✅ العضو ده معندوش تحذيرات.');
  const lines = list
    .slice(-10)
    .map((w, idx) => `${list.length - Math.min(list.length, 10) + idx + 1}. ${w.reason} — <@${w.by}> <t:${Math.floor(w.at / 1000)}:d>`);
  return i.editReply({
    content: `⚠️ تحذيرات <@${user.id}> (${list.length}):\n${lines.join('\n')}`.slice(0, 1900),
    allowedMentions: { parse: [] },
  });
};

handlers.clearwarnings = async (i) => {
  const user = i.options.getUser('member', true);
  const d = guildData(i.guild.id);
  const had = (d.warnings[user.id] || []).length;
  delete d.warnings[user.id];
  save();
  return i.editReply({
    content: had ? `✅ تم مسح ${had} تحذير من <@${user.id}>` : 'العضو ده معندوش تحذيرات.',
    allowedMentions: { parse: [] },
  });
};

handlers.purge = async (i) => {
  const amount = i.options.getInteger('amount', true);
  const user = i.options.getUser('member');
  const ch = i.channel;

  let target = amount;
  if (user) {
    const fetched = await ch.messages.fetch({ limit: 100 });
    target = [...fetched.filter((m) => m.author.id === user.id).values()].slice(0, amount);
    if (!target.length) return i.editReply('❌ ملقتش رسايل للعضو ده في آخر 100 رسالة.');
  }
  // الرسايل الأقدم من 14 يوم ديسكورد مبيسمحش بمسحها بالجملة
  const deleted = await ch.bulkDelete(target, true);
  return i.editReply(`🧹 تم مسح ${deleted.size} رسالة.`);
};

handlers.slowmode = async (i) => {
  const seconds = i.options.getInteger('seconds', true);
  const picked = i.options.getChannel('channel');
  const ch = picked ? await i.guild.channels.fetch(picked.id) : i.channel;
  await ch.setRateLimitPerUser(seconds, `by ${i.user.tag}`);
  return i.editReply(seconds ? `🐢 تم تفعيل السلو مود في <#${ch.id}>: ${seconds} ثانية.` : `✅ تم إيقاف السلو مود في <#${ch.id}>.`);
};

handlers.userinfo = async (i) => {
  const user = i.options.getUser('member') || i.user;
  const m = await getMember(i, user);
  const created = Math.floor(user.createdTimestamp / 1000);

  const embed = new EmbedBuilder()
    .setColor(CONFIG.FEEDBACK_COLOR)
    .setAuthor({ name: user.tag })
    .setThumbnail(user.displayAvatarURL({ extension: 'png', size: 256 }))
    .addFields(
      { name: '🆔 ID', value: user.id },
      { name: '📅 الحساب اتعمل', value: `<t:${created}:D> (<t:${created}:R>)` }
    );

  if (m) {
    const joined = Math.floor(m.joinedTimestamp / 1000);
    const roles = [...m.roles.cache.values()].filter((r) => r.id !== i.guild.id).sort((a, b) => b.position - a.position);
    embed.addFields(
      { name: '📥 دخل السيرفر', value: `<t:${joined}:D> (<t:${joined}:R>)` },
      { name: `🎭 الرولات (${roles.length})`, value: roles.length ? roles.slice(0, 20).map((r) => `<@&${r.id}>`).join(' ') : 'مفيش' }
    );
    if (m.nickname) embed.addFields({ name: '✏️ النك نيم', value: m.nickname });
  }
  const warns = (guildData(i.guild.id).warnings[user.id] || []).length;
  if (warns) embed.addFields({ name: '⚠️ التحذيرات', value: String(warns) });

  return i.editReply({ embeds: [embed], allowedMentions: { parse: [] } });
};

handlers.serverinfo = async (i) => {
  const g = i.guild;
  const created = Math.floor(g.createdTimestamp / 1000);
  const embed = new EmbedBuilder()
    .setColor(CONFIG.FEEDBACK_COLOR)
    .setAuthor({ name: g.name })
    .addFields(
      { name: '👑 الأونر', value: `<@${g.ownerId}>`, inline: true },
      { name: '👥 الأعضاء', value: String(g.memberCount), inline: true },
      { name: '📅 اتعمل', value: `<t:${created}:D>`, inline: true },
      { name: '💬 الرومات', value: String(g.channels.cache.size), inline: true },
      { name: '🎭 الرولات', value: String(g.roles.cache.size), inline: true },
      { name: '🚀 البوست', value: `Level ${g.premiumTier} (${g.premiumSubscriptionCount || 0})`, inline: true }
    );
  const icon = g.iconURL({ extension: 'png', size: 256 });
  if (icon) embed.setThumbnail(icon);
  return i.editReply({ embeds: [embed], allowedMentions: { parse: [] } });
};

handlers.announce = async (i) => {
  const text = i.options.getString('message', true).replace(/\\n/g, '\n');
  const picked = i.options.getChannel('channel');
  const role = i.options.getRole('mention_role');
  const imageUrl = (i.options.getString('image_url') || '').trim();
  if (imageUrl && !isValidUrl(imageUrl)) return i.editReply('❌ رابط الصورة غير صحيح.');

  const ch = picked ? await i.guild.channels.fetch(picked.id) : i.channel;
  const embed = new EmbedBuilder()
    .setColor(CONFIG.FEEDBACK_COLOR)
    .setAuthor({ name: CONFIG.ORG_NAME })
    .setDescription(text.slice(0, 4000))
    .setFooter({ text: formatNow() });
  if (imageUrl) embed.setImage(imageUrl);

  await ch.send({
    content: role ? `<@&${role.id}>` : undefined,
    embeds: [embed],
    allowedMentions: role ? { roles: [role.id] } : { parse: [] },
  });
  return i.editReply(`✅ تم نشر الإعلان في <#${ch.id}>`);
};

handlers.scrimcancel = async (i) => {
  const d = guildData(i.guild.id);
  const notes = [];

  const st = latestScrim(i.guild.id);
  if (st) {
    st.done = true;
    clearTimeout(st.timeoutId);
    activeScrims.delete(st.sent.id);
    await st.sent
      .edit({ embeds: [buildScrimEmbed({ ...st.data, isFinished: false, cancelled: true, remainingSec: 0 })] })
      .catch(() => null);
    notes.push('إعلان السكريم والعداد');
  }
  if (d.scheduled.length) {
    notes.push(`${d.scheduled.length} موعد لفتح التسجيل`);
    d.scheduled = [];
    save();
  }
  if (d.slotSetup && !d.slotSetup.closed) {
    await closeRegistration(i.guild, d, '❌ تم إلغاء السكريم، التسجيل اتقفل.');
    notes.push('التسجيل (اتقفل مع الروم)');
  }

  if (!notes.length) return i.editReply('❌ مفيش سكريم شغال دلوقتي.');
  return i.editReply(`✅ تم إلغاء السكريم:\n• ${notes.join('\n• ')}`);
};

handlers.close = async (i) => {
  const d = guildData(i.guild.id);
  d.dailyClose ??= [];
  // ---- قفل يومي: عرض / إلغاء ----
  if (i.options.getBoolean('daily_list')) {
    if (!d.dailyClose.length) return i.editReply('📭 مفيش قفل يومي متسجل.');
    return i.editReply('📅 القفل اليومي (بتوقيت القاهرة):\n' + d.dailyClose.map((j) => `• الساعة **${j.time}**${j.banner || j.bannerUrl ? ' 🖼️' : ''}`).join('\n'));
  }
  if (i.options.getBoolean('daily_cancel')) {
    if (!d.dailyClose.length) return i.editReply('📭 مفيش قفل يومي يتلغي.');
    for (const j of d.dailyClose) if (j.banner) fs.rmSync(path.join(DATA_DIR, j.banner), { force: true });
    const n = d.dailyClose.length;
    d.dailyClose = [];
    save();
    return i.editReply(`🗑️ تم إلغاء ${n} قفل يومي.`);
  }
  if (!d.slotSetup) return i.editReply('❌ مفيش روم تسجيل. استخدم /slotsetup set الأول.');
  const text = (i.options.getString('message') || '').replace(/\\n/g, '\n').trim();
  const dailyTime = (i.options.getString('daily_time') || '').trim();

  // ---- البانر ----
  const jobId = Date.now().toString(36);
  let banner = null;
  let bannerUrl = null;
  const bannerAtt = i.options.getAttachment('banner');
  const bannerLink = (i.options.getString('banner_url') || '').trim();
  if (bannerAtt) {
    if (!bannerAtt.contentType || !bannerAtt.contentType.startsWith('image/')) return i.editReply('❌ البانر لازم يكون صورة.');
    try {
      const buf = await downloadImage(bannerAtt.url);
      banner = `slotclose-banner-${jobId}.${detectImageExt(buf)}`;
      fs.writeFileSync(path.join(DATA_DIR, banner), buf);
    } catch (e) {
      return i.editReply(`❌ تعذر تحميل البانر: ${e.message}`);
    }
  } else if (bannerLink) {
    if (!isValidUrl(bannerLink)) return i.editReply('❌ رابط البانر مش صحيح.');
    bannerUrl = bannerLink;
  }

  if (dailyTime) {
    const m = dailyTime.match(/^(\d{1,2}):(\d{2})$/);
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) {
      if (banner) fs.rmSync(path.join(DATA_DIR, banner), { force: true });
      return i.editReply('❌ daily_time لازم يكون بصيغة HH:MM مثلًا 23:00');
    }
    const time = `${String(Number(m[1])).padStart(2, '0')}:${m[2]}`;
    for (const old of d.dailyClose) if (old.banner) fs.rmSync(path.join(DATA_DIR, old.banner), { force: true });
    d.dailyClose = [];
    const cn = cairoNow();
    const passed = cn.minutes >= Number(m[1]) * 60 + Number(m[2]);
    d.dailyClose.push({ id: jobId, time, message: text, banner, bannerUrl, lastDate: passed ? cn.date : null });
    save();
    return i.editReply(`🔁 تم! التسجيل هيتقفل كل يوم الساعة **${time}** (توقيت القاهرة)${banner || bannerUrl ? '\n🖼️ مع البانر.' : ''}\nأول مرة: ${passed ? 'بكره' : 'النهارده'}.\nلعرض المواعيد: \`/close daily_list:True\` — للإلغاء: \`/close daily_cancel:True\``);
  }

  await closeRegistration(i.guild, d, text || null, { banner, bannerUrl });
  if (banner) fs.rmSync(path.join(DATA_DIR, banner), { force: true });
  return i.editReply(`🔒 تم قفل التسجيل وروم <#${d.slotSetup.channelId}>`);
};

handlers.open = async (i) => {
  const d = guildData(i.guild.id);
  const picked = i.options.getChannel('channel');
  const channelId = picked ? picked.id : d.slotSetup && d.slotSetup.channelId;
  if (!channelId) return i.editReply('❌ حدد channel أو استخدم /slotsetup set الأول.');

  const text = (i.options.getString('message') || '').replace(/\\n/g, '\n').trim();
  const role = i.options.getRole('mention_role');
  const clear = i.options.getBoolean('clear') ?? true;
  const timeStr = (i.options.getString('time') || '').trim();
  const afterMin = i.options.getInteger('after_minutes');

  // ---- فتح يومي: عرض / إلغاء ----
  d.dailyOpen ??= [];
  const dailyTime = (i.options.getString('daily_time') || '').trim();
  if (i.options.getBoolean('daily_list')) {
    if (!d.dailyOpen.length) return i.editReply('📭 مفيش فتح يومي متسجل.');
    return i.editReply('📅 الفتح اليومي (بتوقيت القاهرة):\n' + d.dailyOpen.map((j) => `• <#${j.channelId}> الساعة **${j.time}**${j.banner || j.bannerUrl ? ' 🖼️' : ''}${j.clear ? ' (مسح القايمة)' : ''}`).join('\n'));
  }
  if (i.options.getBoolean('daily_cancel')) {
    const rm = d.dailyOpen.filter((j) => !picked || j.channelId === picked.id);
    if (!rm.length) return i.editReply('📭 مفيش فتح يومي يتلغي.');
    for (const j of rm) if (j.banner) fs.rmSync(path.join(DATA_DIR, j.banner), { force: true });
    d.dailyOpen = d.dailyOpen.filter((j) => !rm.includes(j));
    save();
    return i.editReply(`🗑️ تم إلغاء ${rm.length} فتح يومي.`);
  }

  // ---- البانر ----
  const jobId = Date.now().toString(36);
  let banner = null;
  let bannerUrl = null;
  const bannerAtt = i.options.getAttachment('banner');
  const bannerLink = (i.options.getString('banner_url') || '').trim();
  if (bannerAtt) {
    if (!bannerAtt.contentType || !bannerAtt.contentType.startsWith('image/')) return i.editReply('❌ البانر لازم يكون صورة.');
    try {
      const buf = await downloadImage(bannerAtt.url);
      banner = `scrimstart-banner-${jobId}.${detectImageExt(buf)}`;
      fs.writeFileSync(path.join(DATA_DIR, banner), buf);
    } catch (e) {
      return i.editReply(`❌ تعذر تحميل البانر: ${e.message}`);
    }
  } else if (bannerLink) {
    if (!isValidUrl(bannerLink)) return i.editReply('❌ رابط البانر مش صحيح.');
    bannerUrl = bannerLink;
  }

  if (dailyTime) {
    const m = dailyTime.match(/^(\d{1,2}):(\d{2})$/);
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) {
      if (banner) fs.rmSync(path.join(DATA_DIR, banner), { force: true });
      return i.editReply('❌ daily_time لازم يكون بصيغة HH:MM مثلًا 20:00');
    }
    const time = `${String(Number(m[1])).padStart(2, '0')}:${m[2]}`;
    // نفس الروم = يستبدل القديم
    for (const old of d.dailyOpen.filter((j) => j.channelId === channelId)) if (old.banner) fs.rmSync(path.join(DATA_DIR, old.banner), { force: true });
    d.dailyOpen = d.dailyOpen.filter((j) => j.channelId !== channelId);
    const cn = cairoNow();
    // لو الميعاد عدّى النهارده، يبدأ من بكره
    const passed = cn.minutes >= Number(m[1]) * 60 + Number(m[2]);
    d.dailyOpen.push({ id: jobId, time, channelId, message: text, roleId: role ? role.id : null, clear, banner, bannerUrl, lastDate: passed ? cn.date : null });
    save();
    return i.editReply(`🔁 تم! التسجيل هيتفتح في <#${channelId}> كل يوم الساعة **${time}** (توقيت القاهرة)${clear ? '\nوالقايمة هتتمسح كل مرة.' : ''}${banner || bannerUrl ? '\n🖼️ مع البانر.' : ''}\nأول مرة: ${passed ? 'بكره' : 'النهارده'}.\nلعرض المواعيد: \`/open daily_list:True\` — للإلغاء: \`/open daily_cancel:True\``);
  }

  let at = Date.now();
  if (timeStr) {
    const m = timeStr.match(/^(\d{1,2}):(\d{2})$/);
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return i.editReply('❌ الوقت لازم يكون بصيغة HH:MM مثلًا 21:30');
    const t = new Date();
    t.setHours(Number(m[1]), Number(m[2]), 0, 0);
    if (t.getTime() <= Date.now()) t.setDate(t.getDate() + 1); // لو الوقت عدّى، بكره
    at = t.getTime();
  } else if (afterMin) {
    at += afterMin * 60 * 1000;
  }

  const job = { id: jobId, at, channelId, message: text, roleId: role ? role.id : null, clear, banner, bannerUrl };
  if (at - Date.now() < 2000) {
    const ok = await openRegistration(i.guild, job);
    if (banner) fs.rmSync(path.join(DATA_DIR, banner), { force: true });
    return i.editReply(ok ? `✅ تم فتح التسجيل في <#${channelId}>${clear ? ' (والقايمة اتمسحت)' : ''}` : '❌ تعذر فتح التسجيل.');
  }
  d.scheduled.push(job);
  save();
  const unix = Math.floor(at / 1000);
  return i.editReply(`⏰ هيتفتح التسجيل في <#${channelId}> <t:${unix}:F> (<t:${unix}:R>)${clear ? '\nوالقايمة هتتمسح وقتها.' : ''}`);
};

function formatUptime(ms) {
  const sec = Math.floor(ms / 1000);
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const parts = [];
  if (d) parts.push(`${d} يوم`);
  if (h) parts.push(`${h} ساعة`);
  parts.push(`${m} دقيقة`);
  return parts.join(' و ');
}

// ======================= WWCD =======================
const WWCD_MAPS = [
  { name: 'Erangel', emoji: '🌲' },
  { name: 'Miramar', emoji: '🏜️' },
  { name: 'Rondo', emoji: '🏙️' },
  { name: 'Taego', emoji: '🌾' },
  { name: 'Vikendi', emoji: '❄️' },
  { name: 'Sanhok', emoji: '🌴' },
  { name: 'Deston', emoji: '🌊' },
  { name: 'Karakin', emoji: '🪨' },
  { name: 'Livik', emoji: '⛰️' },
];

async function wwcdAutocomplete(i) {
  try {
    const focused = String(i.options.getFocused() || '').trim();
    const d = guildData(i.guild.id);
    const names = [...new Set((d.slots || []).filter(Boolean).map((s) => s && s.team).filter(Boolean))];
    const q = normTeam(focused);
    const list = names
      .filter((n) => !q || normTeam(n).includes(q))
      .slice(0, 25)
      .map((n) => ({ name: String(n).slice(0, 100), value: String(n).slice(0, 100) }));
    await i.respond(list);
  } catch (e) {
    console.error('⚠️ WWCD autocomplete:', e.message);
  }
}

handlers.wwcd = async (i) => {
  const team = String(i.options.getString('team', true) || '').trim().slice(0, 60);
  const room = String(i.options.getString('room', true) || '').trim();
  const mvp = String(i.options.getString('mvp') || '').trim().slice(0, 60);
  const img = i.options.getAttachment('banner');

  const DEF_EMOJI = { Erangel: 'emoji_', Miramar: 'M_Mir', Rondo: 'RONDO' };
  let em = (guildData(i.guild.id).wwcdEmojis || {})[room];
  if (!em && DEF_EMOJI[room]) {
    await i.guild.emojis.fetch().catch(() => null);
    const ce = i.guild.emojis.cache.find((e) => e.name === DEF_EMOJI[room]);
    if (ce) em = ce.toString();
  }
  let text = `WWCD : ${team}\nROOM : ${room}${em ? ' ' + em : ''}`;
  if (mvp) text += `\nMVP : ${mvp}`;

  const payload = { content: text, allowedMentions: { parse: [] } };
  if (img) {
    if (!img.contentType || !img.contentType.startsWith('image/')) return i.editReply('❌ لازم البانر يكون صورة.');
    const buf = await downloadImage(img.url);
    payload.files = [new AttachmentBuilder(buf, { name: `wwcd.${detectImageExt(buf) || 'png'}` })];
  }
  await i.channel.send(payload);
  return i.deleteReply().catch(() => null);
};

handlers.wwcdauto = async (i) => {
  const d = guildData(i.guild.id);
  const room = String(i.options.getString('room', true));
  const mvp = String(i.options.getString('mvp') || '').trim().slice(0, 60);
  const prov = aiProvider();
  if (!prov) return i.editReply('❌ محتاج GEMINI_API_KEY في ملف .env عشان أقرا الصور.');
  const atts = [1, 2, 3, 4, 5, 6].map((n) => i.options.getAttachment('image' + n)).filter(Boolean);
  const bufs = [];
  for (const a of atts) {
    if (!a.contentType || !a.contentType.startsWith('image/')) return i.editReply('❌ كل الملفات لازم تكون صور.');
    bufs.push(await downloadImage(a.url));
  }
  const images = bufs.map((b) => ({ mime: 'image/' + (detectImageExt(b) === 'jpg' ? 'jpeg' : detectImageExt(b) || 'png'), data: b.toString('base64') }));
  const known = [...new Set((d.slots || []).filter(Boolean).map((s) => s.team))].slice(0, 40).join(' | ');
  const system = 'You read PUBG Mobile match screenshots. Reply with JSON only.';
  const question =
    `These ${images.length} screenshots are from one match, in order (1 to ${images.length}). Find the screenshot that shows the winning team (rank #1 / Winner Winner Chicken Dinner / top of the results table). ` +
    `Also look through ALL screenshots for the single player with the most kills in the match (the highest kill count / top fragger, from any scoreboard or stats screen). ` +
    `Return {"index": <1-based number of that screenshot, 0 if none shows rank 1>, "team": "<the winning team name exactly as written>", "mvp": "<that top-kills player's name exactly as written, empty string if no kill counts are visible>", "mvp_kills": <their kills as a number, 0 if unknown>}. ` +
    (known ? `Registered team names, for matching spelling: ${known}.` : '');
  let out;
  try {
    const raw = prov === 'gemini' ? await askGemini(system, question, undefined, { images, json: true, temperature: 0 }) : await askClaude(system, question, undefined, { images });
    out = JSON.parse(String(raw).replace(/^```(?:json)?|```$/g, '').trim());
  } catch (e) {
    return i.editReply('❌ معرفتش اقرا السكرينات: ' + String(e.message).slice(0, 150));
  }
  const idx = Number(out.index);
  if (!idx || idx < 1 || idx > images.length) return i.editReply('❌ مش لاقي سكرين فيها التوب 1. ابعت سكرين النتيجة النهائية أو استخدم /wwcd.');
  let team = String(out.team || '').trim().slice(0, 60);
  const q = normTeam(team);
  const hit = (d.slots || []).find((s) => s && q && normTeam(s.team) === q) || (d.slots || []).find((s) => s && q && (normTeam(s.team).includes(q) || q.includes(normTeam(s.team))));
  if (hit) team = hit.team;
  if (!team) return i.editReply('❌ شفت سكرين التوب 1 بس معرفتش اقرا اسم التيم. استخدم /wwcd.');
  const DEF_EMOJI = { Erangel: 'emoji_', Miramar: 'M_Mir', Rondo: 'RONDO' };
  let em = (d.wwcdEmojis || {})[room];
  if (!em && DEF_EMOJI[room]) {
    await i.guild.emojis.fetch().catch(() => null);
    const ce = i.guild.emojis.cache.find((e) => e.name === DEF_EMOJI[room]);
    if (ce) em = ce.toString();
  }
  let text = `WWCD : ${team}\nROOM : ${room}${em ? ' ' + em : ''}`;
  const aiMvp = String(out.mvp || '').trim().slice(0, 60);
  const aiKills = Number(out.mvp_kills) || 0;
  const mvpFinal = mvp || aiMvp;
  if (mvpFinal) text += `\nMVP : ${mvpFinal}${!mvp && aiKills ? ` (${aiKills} kills)` : ''}`;
  const buf = bufs[idx - 1];
  await i.channel.send({ content: text, files: [new AttachmentBuilder(buf, { name: `wwcd.${detectImageExt(buf) || 'png'}` })], allowedMentions: { parse: [] } });
  return i.deleteReply().catch(() => null);
};

handlers.botavatar = async (i) => {
  const reset = i.options.getBoolean('reset');
  const att = i.options.getAttachment('image');
  if (!reset && !att) return i.editReply('❌ ابعت صورة في image أو فعّل reset.');
  let avatar = null;
  if (!reset) {
    if (!att.contentType || !att.contentType.startsWith('image/')) return i.editReply('❌ لازم تكون صورة.');
    if (att.size > 8 * 1024 * 1024) return i.editReply('❌ الصورة كبيرة (الحد 8MB).');
    const buf = await downloadImage(att.url);
    const ext = detectImageExt(buf) || 'png';
    const mime = ext === 'jpg' ? 'jpeg' : ext;
    avatar = `data:image/${mime};base64,${buf.toString('base64')}`;
  }
  try {
    const rest = new REST({ version: '10' }).setToken(CONFIG.TOKEN);
    await rest.patch(Routes.guildMember(i.guild.id, '@me'), { body: { avatar } });
  } catch (e) {
    return i.editReply('❌ ديسكورد رفض: ' + String(e.message).slice(0, 150));
  }
  return i.editReply(reset ? '✅ رجعت الصورة الأصلية في السيرفر ده.' : '✅ اتغيرت صورة البوت في السيرفر ده. ممكن تاخد دقايق تظهر.');
};

handlers.servericon = async (i) => {
  const url = i.guild.iconURL({ extension: 'png', size: 1024, forceStatic: true });
  if (!url) return i.editReply('❌ السيرفر ده مفيهوش صورة.');
  const buf = await downloadImage(url);
  return i.editReply({ content: '🖼️ صورة السيرفر:', files: [new AttachmentBuilder(buf, { name: 'server-icon.png' })] });
};

handlers.wwcdemoji = async (i) => {
  const map = i.options.getString('map', true);
  const emoji = String(i.options.getString('emoji', true) || '').trim().slice(0, 64);
  const d = guildData(i.guild.id);
  d.wwcdEmojis ??= {};
  if (emoji === '-' || emoji.toLowerCase() === 'off') delete d.wwcdEmojis[map];
  else d.wwcdEmojis[map] = emoji;
  save();
  return i.editReply(d.wwcdEmojis[map] ? `✅ ${map} : ${d.wwcdEmojis[map]}` : `✅ اتشال الإيموجي من ${map}`);
};

handlers.ping = async (i) => {
  const t0 = Date.now();
  await i.editReply('🏓 بقيس السرعة...');
  const api = Date.now() - t0;
  const ws = Math.round(client.ws.ping);
  return i.editReply(
    `🏓 **Pong!** البوت شغال ✅\n` +
      `⚡ زمن الاستجابة: **${api}ms**\n` +
      `📡 WebSocket: **${ws >= 0 ? `${ws}ms` : '—'}**\n` +
      `⏱️ شغال من: ${formatUptime(process.uptime() * 1000)}\n` +
      `🏠 السيرفرات: ${client.guilds.cache.size}`
  );
};

// ---- نتيجة السكريم ----
function buildResultEmbed(ctx, stage) {
  const places = [
    { icon: '🥇', label: 'FIRST PLACE', idx: 0, revealAt: 3 },
    { icon: '🥈', label: 'SECOND PLACE', idx: 1, revealAt: 2 },
    { icon: '🥉', label: 'THIRD PLACE', idx: 2, revealAt: 1 },
  ];
  const blocks = [];
  if (stage === 0) blocks.push('🥁 **جاري إعلان النتايج...**\n▫️▫️▫️');
  if (stage === 3) blocks.push('🎉✨🎊 **CONGRATULATIONS** 🎊✨🎉');
  for (const p of places) {
    if (stage < p.revealAt) {
      blocks.push(`${p.icon} ━━━ **${p.label}** ━━━\n❓ ❓ ❓`);
    } else {
      const pts = ctx.pts[p.idx] ? `  ·  \`${ctx.pts[p.idx]} PTS\`` : '';
      const crown = p.idx === 0 ? ' 👑' : '';
      blocks.push(`${p.icon} ━━━ **${p.label}** ━━━\n✨ **${ctx.teams[p.idx]}**${crown}${pts}`);
    }
  }
  if (stage === 3 && ctx.mvp) {
    blocks.push(`⭐ **MVP** — ${ctx.mvp}${ctx.mvpKills !== null ? `  ·  \`${ctx.mvpKills} KILLS\`` : ''}`);
  }

  const embed = new EmbedBuilder()
    .setColor(stage === 3 ? 0xf1c40f : 0x5865f2)
    .setAuthor({ name: `${ctx.guildName} SCRIMS` })
    .setTitle(`🏆 ${ctx.title} 🏆`)
    .setDescription(blocks.join('\n\n'))
    .setFooter({ text: formatNow() });
  if (stage === 3) {
    if (ctx.file) embed.setImage(`attachment://${ctx.file.name}`);
    else if (ctx.imageUrl) embed.setImage(ctx.imageUrl);
  }
  return embed;
}

handlers.scrimresult = async (i) => {
  const clip = (v, n) => String(v || '').trim().slice(0, n);
  const att = i.options.getAttachment('image');
  const imageUrl = clip(i.options.getString('image_url'), 500);
  if (imageUrl && !isValidUrl(imageUrl)) return i.editReply('❌ رابط الصورة غير صحيح.');

  let file = null;
  if (att) {
    if (!att.contentType || !att.contentType.startsWith('image/')) return i.editReply('❌ لازم تبعت صورة.');
    const buf = await downloadImage(att.url);
    file = { buf, name: `result.${detectImageExt(buf)}` };
  }

  const mvpKills = i.options.getInteger('mvp_kills');
  const ctx = {
    guildName: i.guild.name,
    title: clip(i.options.getString('title'), 60) || 'SCRIM RESULTS',
    teams: ['first', 'second', 'third'].map((n) => clip(i.options.getString(n, true), 60)),
    pts: ['first_pts', 'second_pts', 'third_pts'].map((n) => clip(i.options.getString(n), 20)),
    mvp: clip(i.options.getString('mvp'), 40),
    mvpKills: mvpKills === null || mvpKills === undefined ? null : mvpKills,
    file,
    imageUrl: file ? null : imageUrl || null,
  };

  const picked = i.options.getChannel('channel');
  const ch = picked ? await i.guild.channels.fetch(picked.id).catch(() => null) : i.channel;
  if (!ch || !ch.isTextBased()) return i.editReply('❌ تعذر الوصول إلى الروم.');
  const role = i.options.getRole('mention_role');
  const content = role ? `<@&${role.id}>` : undefined;
  const allowedMentions = role ? { roles: [role.id] } : { parse: [] };
  const finalPayload = () => {
    const payload = { embeds: [buildResultEmbed(ctx, 3)] };
    if (file) payload.files = [new AttachmentBuilder(file.buf, { name: file.name })];
    return payload;
  };

  if (i.options.getBoolean('animate') === false) {
    await ch.send({ content, allowedMentions, ...finalPayload() });
    return i.editReply('✅ تم نشر النتيجة.');
  }

  // كشف تدريجي: التالت ثم التاني ثم الأول
  const sent = await ch.send({ content, allowedMentions, embeds: [buildResultEmbed(ctx, 0)] });
  [1, 2, 3].forEach((stage, idx) => {
    setTimeout(() => {
      const payload = stage === 3 ? finalPayload() : { embeds: [buildResultEmbed(ctx, stage)] };
      sent.edit(payload).catch((e) => console.error('⚠️ تعذر تحديث النتيجة:', e.message));
    }, (idx + 1) * 2500);
  });
  return i.editReply('🎬 جاري إعلان النتيجة بالتدريج...');
};

handlers.scrimdelay = async (i) => {
  const minutes = i.options.getInteger('minutes', true);
  const st = latestScrim(i.guild.id);
  if (!st) return i.editReply('❌ مفيش سكريم شغال دلوقتي.');
  st.endTime += minutes * 60 * 1000;
  st.data.minutes += minutes;
  return i.editReply(`⏳ تم تأجيل السكريم ${minutes} دقيقة.`);
};

const DEFAULT_SLOT_MAX = 25;
const slotMax = (d) => (d.slotSetup && d.slotSetup.max) || DEFAULT_SLOT_MAX;

// اسم مبسّط للمقارنة (من غير مسافات أو رموز أو حروف كبيرة)
function normTeam(str) {
  return String(str || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

function padSlots(d, n) {
  while (d.slots.length < n) d.slots.push(null);
}

// نوع الفريق: pinned (متثبت) / priority (أولوية) / normal
function slotKind(d, entry) {
  const n = normTeam(entry.team);
  if (d.slotRules.pins[n]) return 'pinned';
  if (entry.priority || d.slotRules.priorityTeams.some((t) => normTeam(t) === n)) return 'priority';
  return 'normal';
}

function hasPriorityRole(d, member) {
  return !!member && d.slotRules.priorityRoles.some((id) => member.roles.cache.has(id));
}

// أول سلوت فاضي، وسلوت 1 محجوز فاضي دايمًا
function firstFreeSlot(d) {
  const max = slotMax(d);
  for (let n = 2; n <= max; n++) if (!d.slots[n - 1] && !(d.lockedSlots || []).includes(n)) return n;
  return null;
}

// بيدخّل الفريق في start، وبيزحزح اللي بعده لتحت لحد أول مكان فاضي (من غير ما يلمس المحميين)
function insertWithShift(d, entry, start, max, isProtected) {
  const positions = [];
  const movable = [];
  let foundFree = false;
  for (let pos = start; pos <= max; pos++) {
    const occ = d.slots[pos - 1];
    if (occ && isProtected(occ)) continue;
    positions.push(pos);
    if (occ) movable.push(occ);
    else {
      foundFree = true;
      break;
    }
  }
  if (!foundFree) return false;
  const queue = [entry, ...movable];
  positions.forEach((pos, idx) => {
    d.slots[pos - 1] = queue[idx];
  });
  return true;
}

// بيحط الفريق في مكانه حسب نوعه، وبيرجّع { slot, moved } أو null لو القايمة مليانة
function placeEntry(d, entry) {
  const max = slotMax(d);
  if (!firstFreeSlot(d)) return null;
  padSlots(d, max);
  const before = new Map();
  d.slots.forEach((t, idx) => {
    if (t) before.set(t, idx + 1);
  });

  const kind = slotKind(d, entry);
  let ok = true;
  if (kind === 'normal') {
    d.slots[firstFreeSlot(d) - 1] = entry;
  } else if (kind === 'pinned') {
    const start = Math.min(d.slotRules.pins[normTeam(entry.team)].slot, max);
    ok = insertWithShift(d, entry, start, max, (occ) => slotKind(d, occ) === 'pinned');
  } else {
    let start = 2;
    while (start <= max && d.slots[start - 1] && slotKind(d, d.slots[start - 1]) !== 'normal') start++;
    ok = insertWithShift(d, entry, start, max, (occ) => slotKind(d, occ) !== 'normal');
  }
  if (!ok) return null;

  const moved = [];
  for (const [t, from] of before) {
    const to = d.slots.indexOf(t) + 1;
    if (to !== from) moved.push({ entry: t, from, to });
  }
  return { slot: d.slots.indexOf(entry) + 1, moved };
}

function movedText(moved) {
  if (!moved.length) return '';
  return (
    '\n🔄 ' +
    moved
      .map((m) => `**${m.entry.team}** اتنقل من ${m.from} إلى ${m.to}${m.entry.captainId ? ` (<@${m.entry.captainId}>)` : ''}`)
      .join(' | ')
  );
}

function buildSlotEmbed(d, guild) {
  const max = slotMax(d);
  const lines = [];
  let filled = 0;
  for (let n = 1; n <= max; n++) {
    const t = d.slots[n - 1];
    const num = String(n).padStart(2, '0');
    if (t) {
      filled++;
      const star = slotKind(d, t) !== 'normal' ? ' ⭐' : '';
      const logo = t.emoji && d.slotRules.logos !== false ? `${t.emoji} ` : '';
      lines.push(`\`${num}\` ${logo}**${t.team}**${star}${t.captainId ? ` — <@${t.captainId}>` : ''}`);
    } else {
      lines.push(`\`${num}\` —`);
    }
  }
  const embed = new EmbedBuilder()
    .setColor(CONFIG.FINAL_COLOR)
    .setAuthor({ name: orgLabel(guild) })
    .setTitle(`📋 SLOT LIST (${filled}/${max - 1})`)
    .setDescription(lines.join('\n').slice(0, 4000))
    .setFooter({ text: formatNow() });
  if (d.waitlist.length) {
    const wl = d.waitlist.slice(0, 10).map((t, idx) => `\`${idx + 1}\` ${t.team}${t.captainId ? ` — <@${t.captainId}>` : ''}`);
    if (d.waitlist.length > 10) wl.push(`… و ${d.waitlist.length - 10} كمان`);
    embed.addFields({ name: `⏳ قايمة الانتظار (${d.waitlist.length})`, value: wl.join('\n').slice(0, 1000) });
  }
  return embed;
}

// بيحدّث رسالة قايمة السلوتات (مع كل تسجيل وكل حذف). لو مفيش روم قايمة بتتحط في روم التسجيل.
// العمليات بتتنفذ ورا بعض عشان ما يحصلش تكرار أو رسالة قديمة.
const slotListQueues = new Map();
function refreshSlotList(guild) {
  const prev = slotListQueues.get(guild.id) || Promise.resolve();
  const next = prev.then(() => doRefreshSlotList(guild)).catch((e) => console.error('⚠️ تعذر تحديث قايمة السلوتات:', e.message));
  slotListQueues.set(guild.id, next);
  return next;
}

async function updateSlotListMessage(guild) {
  const d = guildData(guild.id);
  const cfg = d.slotSetup;
  if (!cfg) return;
  const ch = await guild.channels.fetch(cfg.listChannelId || cfg.channelId).catch(() => null);
  if (!ch || !ch.isTextBased()) return;

  const payload = { embeds: [buildSlotEmbed(d, guild)], allowedMentions: { parse: [] } };
  if (cfg.listMessageId) {
    const msg = await ch.messages.fetch(cfg.listMessageId).catch(() => null);
    if (msg) {
      const ok = await msg.edit(payload).then(
        () => true,
        (e) => {
          console.error('⚠️ تعذر تعديل رسالة القايمة، هتتبعت من جديد:', e.message);
          return false;
        }
      );
      if (ok) return;
    }
  }
  const sent = await ch.send(payload).catch((e) => {
    console.error('⚠️ تعذر إرسال رسالة القايمة:', e.message);
    return null;
  });
  if (sent) {
    cfg.listMessageId = sent.id;
    save();
  }
}

// ---- رياكت رقم السلوت (من إيموجيات الأرقام اللي في السيرفر) ----
const NUM_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

// بيطلّع الرقم من اسم الإيموجي (slot_10 / n10 / 10 / ten)
function emojiNumber(name, prefix) {
  let n = String(name || '').toLowerCase();
  if (/^slot_[a-z0-9]{6}$/.test(n)) return null; // إيموجيات لوجو الفرق
  if (prefix) {
    if (!n.startsWith(prefix.toLowerCase())) return null;
    n = n.slice(prefix.length);
  }
  const digits = n.match(/\d+/g);
  if (digits) return Number(digits[digits.length - 1]);
  const w = NUM_WORDS.indexOf(n.replace(/[^a-z]/g, ''));
  return w >= 0 ? w : null;
}

function numberEmojiMap(guild, ne) {
  const map = new Map();
  const cache = guild.emojis && guild.emojis.cache;
  for (const e of cache ? cache.values() : []) {
    if (e.available === false) continue;
    const n = emojiNumber(e.name, ne.prefix);
    if (n !== null && !map.has(n)) map.set(n, e.toString());
  }
  return map;
}

// الإيموجي (أو الإيموجيات) المناسب لرقم السلوت: مخصص ← إيموجي السيرفر ← أرقام السيرفر مركبة ← أرقام يونيكود
function numberEmojisFor(guild, d, slot) {
  const ne = d.slotRules.numberEmojis;
  if (ne.custom && ne.custom[slot]) return [ne.custom[slot]];
  const map = numberEmojiMap(guild, ne);
  if (map.has(slot)) return [map.get(slot)];
  const digs = String(slot).split('');
  if (digs.length > 1 && digs.every((x) => map.has(Number(x)))) return digs.map((x) => map.get(Number(x)));
  if (slot === 10) return ['🔟'];
  return digs.map((x) => `${x}\uFE0F\u20E3`);
}

async function findRegistrationMessage(guild, cfg, entry) {
  const ch = await guild.channels.fetch(cfg.channelId).catch(() => null);
  if (!ch || !ch.isTextBased()) return null;
  for (const id of entry.msgIds || []) {
    const msg = await ch.messages.fetch(id).catch(() => null);
    if (msg) return msg;
  }
  return null;
}

// بيظبط رياكت الرقم على رسالة كل فريق حسب سلوته الحالي (بيتنفذ مع كل تحديث للقايمة)
async function syncNumberReactions(guild, d) {
  const cfg = d.slotSetup;
  if (!cfg) return;
  const ne = d.slotRules.numberEmojis;
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  let changed = false;

  const apply = async (entry, desired, slotValue) => {
    const have = entry.numReact || [];
    if (entry.numSlot === slotValue && same(have, desired)) return;
    const msg = await findRegistrationMessage(guild, cfg, entry);
    if (msg) {
      for (const e of have) {
        if (desired.includes(e)) continue;
        const r = msg.reactions && msg.reactions.resolve ? msg.reactions.resolve(emojiKey(e)) : null;
        if (r) await r.users.remove(client.user.id).catch(() => null);
      }
      for (const e of desired) {
        if (!have.includes(e)) await msg.react(e).catch((err) => warnReactFailure('slots', e, err));
      }
    }
    entry.numSlot = slotValue;
    entry.numReact = msg ? desired : [];
    changed = true;
  };

  for (let idx = 0; idx < d.slots.length; idx++) {
    const entry = d.slots[idx];
    if (!entry) continue;
    await apply(entry, ne.enabled ? numberEmojisFor(guild, d, idx + 1) : [], idx + 1);
  }
  // اللي في الانتظار مالهمش رقم
  for (const w of d.waitlist) if (w.numReact && w.numReact.length) await apply(w, [], null);
  if (changed) save();
}

async function doRefreshSlotList(guild) {
  await updateSlotListMessage(guild);
  await syncNumberReactions(guild, guildData(guild.id)).catch((e) => console.error('⚠️ تعذر تحديث رياكت الأرقام:', e.message));
}

// ---- شعار الفريق كإيموجي صغير جنب الاسم ----
async function prepareLogo(buf) {
  if (buf.length <= 256 * 1024) return buf;
  try {
    // لو مكتبة jimp متسطبة بنصغّر الصورة، وإلا بنتجاهل الشعار
    const mod = require('jimp');
    const Jimp = mod.Jimp || mod;
    const img = await Jimp.read(buf);
    try {
      img.resize({ w: 128, h: 128 });
    } catch {
      img.resize(128, 128);
    }
    const out = img.getBuffer ? await img.getBuffer('image/png') : await img.getBufferAsync('image/png');
    return out.length <= 256 * 1024 ? out : null;
  } catch {
    return null;
  }
}

let warnedOldDiscordJs = false;

// الشعار بيتحول لإيموجي خاص بالبوت نفسه (Application Emoji)، مش بيستهلك إيموجيات السيرفر
async function createLogoEmoji(guild, buf, team) {
  const ready = await prepareLogo(buf);
  if (!ready) return null;
  const name = `slot_${Math.random().toString(36).slice(2, 8)}`;

  const appEmojis = client.application && client.application.emojis;
  if (appEmojis && typeof appEmojis.create === 'function') {
    try {
      const e = await appEmojis.create({ attachment: ready, name });
      return { id: e.id, text: e.toString(), scope: 'app' };
    } catch (err) {
      console.error('⚠️ تعذر إنشاء إيموجي الشعار:', err.message);
      return null;
    }
  }

  // نسخة discord.js قديمة: مفيش إيموجي للبوت، فنستخدم إيموجي السيرفر لو فيه مكان
  if (!warnedOldDiscordJs) {
    warnedOldDiscordJs = true;
    console.error('ℹ️ حدّث المكتبة لإيموجيات البوت (مش بتاخد من إيموجيات السيرفر): npm install discord.js@latest');
  }
  try {
    const e = await guild.emojis.create({ attachment: ready, name, reason: `شعار ${team}` });
    return { id: e.id, text: e.toString(), scope: 'guild' };
  } catch {
    return null; // مفيش مكان، بنكمل من غير لوجو
  }
}

// نفس الإنشاء بس بحد أقصى 6 ثواني عشان التسجيل ما يتعلقش
async function createLogoEmojiSafe(guild, buf, team) {
  const work = createLogoEmoji(guild, buf, team).catch(() => null);
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), 6000));
  const em = await Promise.race([work, timeout]);
  if (!em) {
    // لو خلص متأخر بنمسحه عشان ما يفضلش إيموجي زيادة
    work.then((late) => late && deleteLogoEmoji(guild, { emojiId: late.id, emojiScope: late.scope })).catch(() => null);
  }
  return em;
}

async function deleteLogoEmoji(guild, entry) {
  if (!entry || !entry.emojiId) return;
  if (entry.emojiScope === 'app') {
    const appEmojis = client.application && client.application.emojis;
    if (appEmojis && typeof appEmojis.delete === 'function') await appEmojis.delete(entry.emojiId).catch(() => null);
  } else {
    await guild.emojis.delete(entry.emojiId, 'حذف تسجيل').catch(() => null);
  }
}

// بيشيل تسجيل من القايمة (ومعاه الإيموجي والرول التلقائي) كأنه مسجلش
async function removeEntry(guild, d, idx) {
  const entry = d.slots[idx];
  if (!entry) return null;
  d.slots[idx] = null;
  await deleteLogoEmoji(guild, entry);
  const roleId = d.slotRules.acceptRoleId;
  if (roleId && entry.captainId && !d.slots.some((t) => t && t.captainId === entry.captainId)) {
    const m = await guild.members.fetch(entry.captainId).catch(() => null);
    if (m && m.roles.cache.has(roleId)) await m.roles.remove(roleId, 'تم حذف تسجيله من السلوتات').catch(() => null);
  }
  return entry;
}

async function clearAllSlots(guild, d) {
  for (let idx = 0; idx < d.slots.length; idx++) await removeEntry(guild, d, idx);
  d.slots = [];
  for (const w of d.waitlist) await deleteLogoEmoji(guild, w);
  d.waitlist = [];
}

// مفتاح الإيموجي لإزالة الرياكت (id للمخصص، والحرف نفسه للعادي)
function emojiKey(e) {
  const m = String(e).match(/^<a?:\w+:(\d+)>$/);
  return m ? m[1] : e;
}

// بيحط رياكت على رسالة التسجيل: accepted (مقبول) أو waiting (بعد ما القايمة كملت)
async function setEntryReaction(guild, d, entry, kind) {
  const cfg = d.slotSetup;
  if (!cfg) return;
  const want = kind === 'accepted' ? d.slotRules.acceptEmoji : d.slotRules.fullEmoji;
  const other = kind === 'accepted' ? d.slotRules.fullEmoji : d.slotRules.acceptEmoji;
  if (!want && !other) return;

  const ch = await guild.channels.fetch(cfg.channelId).catch(() => null);
  if (!ch || !ch.isTextBased()) return;
  for (const id of entry.msgIds || []) {
    const msg = await ch.messages.fetch(id).catch(() => null);
    if (!msg) continue;
    if (other && other !== want) {
      const old = msg.reactions && msg.reactions.resolve ? msg.reactions.resolve(emojiKey(other)) : null;
      if (old) await old.users.remove(client.user.id).catch(() => null);
    }
    if (want) await msg.react(want).catch((e) => warnReactFailure('slots', want, e));
    return; // أول رسالة موجودة بس
  }
}

// لما يتفضى مكان: أول واحد في قايمة الانتظار يدخل (الأولوية للمثبتين وأصحاب الأولوية)
async function promoteWaitlist(guild, d) {
  const promoted = [];
  while (d.waitlist.length && firstFreeSlot(d)) {
    let idx = d.waitlist.findIndex((t) => slotKind(d, t) !== 'normal');
    if (idx < 0) idx = 0;
    const [entry] = d.waitlist.splice(idx, 1);
    const res = placeEntry(d, entry);
    if (!res) {
      d.waitlist.splice(idx, 0, entry);
      break;
    }
    promoted.push({ entry, slot: res.slot });
  }
  if (!promoted.length) return;
  save();

  for (const p of promoted) {
    await setEntryReaction(guild, d, p.entry, 'accepted');
    if (d.slotRules.acceptRoleId && p.entry.captainId) {
      const m = await guild.members.fetch(p.entry.captainId).catch(() => null);
      if (m) await m.roles.add(d.slotRules.acceptRoleId, 'دخل من قايمة الانتظار').catch(() => null);
    }
  }
  const ch = d.slotSetup ? await guild.channels.fetch(d.slotSetup.channelId).catch(() => null) : null;
  if (ch && ch.isTextBased()) {
    const text = promoted
      .map((p) => `🎉 ${p.entry.captainId ? `<@${p.entry.captainId}> ` : ''}تم قبول **${p.entry.team}** من قايمة الانتظار — سلوتك رقم **${p.slot}**`)
      .join('\n');
    await ch
      .send({ content: text, allowedMentions: { users: promoted.map((p) => p.entry.captainId).filter(Boolean) } })
      .catch(() => null);
  }
}

// لما رسالة التسجيل تتمسح، التسجيل بتاعها يتشال (واللي بعده في الانتظار يدخل مكانه)
async function handleDeletedRegistration(guildId, messageId) {
  if (botDeleted.has(messageId) || !db[guildId]) return;
  const d = guildData(guildId);
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return;
  const hit = (t) => t && Array.isArray(t.msgIds) && t.msgIds.includes(messageId);

  const wIdx = d.waitlist.findIndex(hit);
  if (wIdx >= 0) {
    const [w] = d.waitlist.splice(wIdx, 1);
    await deleteLogoEmoji(guild, w);
    save();
    await refreshSlotList(guild);
    return;
  }
  const idx = d.slots.findIndex(hit);
  if (idx < 0) return;
  await removeEntry(guild, d, idx);
  save();
  await promoteWaitlist(guild, d);
  await refreshSlotList(guild);
}

// أقصى عدد تسجيلات للعضو: الافتراضي، أو أعلى حد من رولاته
function userLimit(d, member) {
  const limits = Object.entries(d.slotRules.roleLimits)
    .filter(([roleId]) => member && member.roles.cache.has(roleId))
    .map(([, n]) => n);
  return limits.length ? Math.max(...limits) : d.slotRules.defaultLimit;
}

async function closeRegistration(guild, d, text, bannerJob) {
  const cfg = d.slotSetup;
  if (!cfg) return;
  cfg.closed = true;
  save();
  const ch = await guild.channels.fetch(cfg.channelId).catch(() => null);
  if (!ch) return;
  const closePayload = { allowedMentions: { parse: ['roles', 'everyone'] } };
  if (text) closePayload.content = text;
  if (bannerJob && (bannerJob.banner || bannerJob.bannerUrl)) {
    const file = bannerJob.banner ? path.join(DATA_DIR, bannerJob.banner) : null;
    if (file && fs.existsSync(file)) {
      closePayload.files = [new AttachmentBuilder(file, { name: bannerJob.banner })];
    } else if (bannerJob.bannerUrl) {
      closePayload.content = [closePayload.content, bannerJob.bannerUrl].filter(Boolean).join('\n');
    }
  }
  if (closePayload.content || closePayload.files) {
    await ch
      .send(closePayload)
      .catch((e) => console.error('⚠️ تعذر إرسال رسالة قفل التسجيل:', e.message));
  }
  if (ch.permissionOverwrites) {
    await ch.permissionOverwrites
      .edit(guild.roles.everyone, { SendMessages: false })
      .catch((e) => console.error('⚠️ تعذر قفل روم التسجيل:', e.message));
  }
}

// لما القايمة تكمل: بنبعت الليست النهائية ومعاها منشن للكل عشان الكل يشوفها
async function announceFullList(guild, d) {
  const cfg = d.slotSetup;
  const mode = d.slotRules.fullPing || 'captains';
  if (!cfg || mode === 'off') return;
  const ch = await guild.channels.fetch(cfg.listChannelId || cfg.channelId).catch(() => null);
  if (!ch || !ch.isTextBased()) return;

  const ids = [...new Set(d.slots.filter((t) => t && t.captainId).map((t) => t.captainId))];
  let content;
  let allowedMentions;
  if (mode === 'everyone') {
    content = '@everyone';
    allowedMentions = { parse: ['everyone'] };
  } else {
    content = ids.map((id) => `<@${id}>`).join(' ').slice(0, 1900);
    allowedMentions = { users: ids };
  }
  await ch
    .send({ content: content || undefined, embeds: [buildSlotEmbed(d, guild)], allowedMentions })
    .catch((e) => console.error('⚠️ تعذر إرسال الليست النهائية:', e.message));
}

async function onListFull(guild, d) {
  await closeRegistration(guild, d, d.slotRules.fullMessage || '✅ اكتملت قايمة السلوتات، تم قفل التسجيل.');
  await announceFullList(guild, d);
}

// لو القايمة اتملت (من تسجيل أو إضافة يدوي) نقفل ونبعت الليست
async function maybeFull(guild, d) {
  if (d.slotSetup && !d.slotSetup.closed && d.slotRules.fullAction === 'close' && !firstFreeSlot(d)) {
    await onListFull(guild, d);
  }
}

async function openRegistration(guild, job) {
  const d = guildData(guild.id);
  const ch = await guild.channels.fetch(job.channelId).catch(() => null);
  if (!ch || !ch.isTextBased()) {
    console.error('⚠️ تعذر فتح التسجيل: الروم مش متاح.');
    return false;
  }
  if (job.clear) await clearAllSlots(guild, d);
  if (!d.slotSetup) {
    d.slotSetup = { channelId: ch.id, max: DEFAULT_SLOT_MAX, listChannelId: null, listMessageId: null, deleteMessage: false, closed: false };
  }
  d.slotSetup.channelId = ch.id;
  d.slotSetup.closed = false;
  save();

  if (ch.permissionOverwrites) {
    await ch.permissionOverwrites
      .edit(guild.roles.everyone, { SendMessages: null })
      .catch((e) => console.error('⚠️ تعذر فتح روم التسجيل:', e.message));
  }
  const content = [job.roleId ? `<@&${job.roleId}>` : '', job.message].filter(Boolean).join('\n');
  const payload = { allowedMentions: { parse: ['roles', 'everyone'] } };
  if (content) payload.content = content;
  if (job.banner || job.bannerUrl) {
    const file = job.banner ? path.join(DATA_DIR, job.banner) : null;
    if (file && fs.existsSync(file)) {
      payload.files = [new AttachmentBuilder(file, { name: job.banner })];
    } else if (job.bannerUrl) {
      payload.content = [payload.content, job.bannerUrl].filter(Boolean).join('\n');
    }
  }
  if (payload.content || payload.files) {
    await ch.send(payload).catch((e) => console.error('⚠️ تعذر إرسال رسالة فتح التسجيل:', e.message));
  }
  await refreshSlotList(guild);
  return true;
}

// أي رسالة في روم التسجيل = تسجيل فريق (لازم لوجو) وإعطاؤه سلوت حسب الأولويات
async function handleSlotRegistration(message, d) {
  const cfg = d.slotSetup;
  if (cfg.closed) return; // التسجيل مقفول
  const uid = message.author.id;
  const content = (message.content || '').trim();

  // كلام بالعربي = مش تسجيل، منسيبوه ومنردش عليه
  if (/[\u0600-\u06FF]/.test(content)) return;

  const logo = message.attachments.find((a) => a.contentType && a.contentType.startsWith('image/'));
  if (!logo) {
    // الأدمن/المنظمين بيتكلموا براحتهم، غيرهم من غير لوجو بتتمسح رسالتهم
    if (message.member?.permissions?.has(PermissionFlagsBits.ManageMessages)) return;
    await botDelete(message);
    const note = await message.channel
      .send({ content: `❌ <@${uid}> لازم تبعت لوجو الفريق مع اسم الفريق.`, allowedMentions: { users: [uid] } })
      .catch(() => null);
    if (note) setTimeout(() => botDelete(note), 6000);
    return;
  }

  const rep = d.repeat[message.channel.id];
  let replied = false;
  const answer = async (text, extraUsers = []) => {
    const payload = { content: text, allowedMentions: { parse: [], users: [uid, ...extraUsers] } };
    const deletedOriginal = cfg.deleteMessage || (rep && rep.deleteOriginal);
    if (!deletedOriginal && !replied) {
      replied = true;
      const ok = await message.reply(payload).then(() => true, () => false);
      if (ok) return;
    }
    await message.channel.send(payload).catch(() => null);
  };

  if (d.slotRules.blockedRoles.some((r) => message.member?.roles.cache.has(r))) {
    return answer(`❌ <@${uid}> تسجيلك مش مقبول.`);
  }

  const firstLine = content.split('\n')[0].trim();
  const team = (firstLine || message.member?.displayName || message.author.username).slice(0, 40);
  const key = normTeam(team);

  const bl = d.blacklist.find((b) => b.key === key && b.until > Date.now());
  if (bl) {
    return answer(`🚫 <@${uid}> التيم **${team}** في البلاك ليست لحد <t:${Math.floor(bl.until / 1000)}:F>\n📝 السبب: ${bl.reason}`);
  }

  const mine = d.slots.map((t, idx) => (t && t.captainId === uid ? idx : -1)).filter((x) => x >= 0);
  const same = mine.find((idx) => normTeam(d.slots[idx].team) === key);
  if (same !== undefined) {
    return answer(`ℹ️ <@${uid}> انت مسجل بالفعل بالتيم ده، سلوتك رقم **${same + 1}**`);
  }
  const sameWait = d.waitlist.findIndex((t) => t.captainId === uid && normTeam(t.team) === key);
  if (sameWait >= 0) {
    return answer(`ℹ️ <@${uid}> انت مسجل بالفعل بالتيم ده في قايمة الانتظار (رقم **${sameWait + 1}**).`);
  }
  const limit = userLimit(d, message.member);
  const myCount = mine.length + d.waitlist.filter((t) => t.captainId === uid).length;
  if (myCount >= limit) {
    return answer(`❌ <@${uid}> وصلت للحد الأقصى للتسجيل (${limit}).`);
  }
  if (d.slots.some((t) => t && normTeam(t.team) === key) || d.waitlist.some((t) => normTeam(t.team) === key)) {
    return answer(`❌ <@${uid}> اسم التيم ده مسجل لحد تاني، اكتب اسم تاني.`);
  }

  // تحميل اللوجو قبل ما الرسالة الأصلية تتمسح
  let logoBuf = null;
  try {
    const res = await fetch(logo.url);
    if (res.ok) logoBuf = Buffer.from(await res.arrayBuffer());
  } catch {
    logoBuf = null;
  }

  const entry = { team, captainId: uid, priority: hasPriorityRole(d, message.member), msgIds: [message.id] };
  const waitMode = d.slotRules.fullAction !== 'close';
  let res = placeEntry(d, entry);
  let bumped = null;

  // فريق مثبت أو أولوية والقايمة مليانة: آخر فريق عادي ينزل لقايمة الانتظار ويدخل هو
  if (!res && waitMode && slotKind(d, entry) !== 'normal') {
    let last = -1;
    for (let n = d.slots.length - 1; n >= 1; n--) {
      if (d.slots[n] && slotKind(d, d.slots[n]) === 'normal') {
        last = n;
        break;
      }
    }
    if (last >= 0) {
      bumped = d.slots[last];
      d.slots[last] = null;
      res = placeEntry(d, entry);
      if (res) d.waitlist.unshift(bumped);
      else {
        d.slots[last] = bumped;
        bumped = null;
      }
    }
  }

  const accepted = !!res;
  if (!accepted) {
    if (!waitMode) return answer(`❌ <@${uid}> السلوتات كلها اتملت.`);
    d.waitlist.push(entry);
  }

  // اللوجو كإيموجي صغير (لو الميزة شغالة)
  if (d.slotRules.logos !== false && logoBuf && detectImageExt(logoBuf)) {
    const em = await createLogoEmojiSafe(message.guild, logoBuf, team);
    if (em) {
      entry.emojiId = em.id;
      entry.emoji = em.text;
      entry.emojiScope = em.scope;
    }
  }

  // لو الـ repeat شغال: نسخة التسجيل الأول، وبعدها رد السلوت
  if (rep) {
    const copyId = await handleRepeat(message, rep);
    if (copyId) entry.msgIds.push(copyId);
  }
  save();

  if (accepted) {
    const extraUsers = res.moved.map((m) => m.entry.captainId).filter(Boolean);
    const bumpText = bumped ? `\n⏳ **${bumped.team}** اتنقل لقايمة الانتظار${bumped.captainId ? ` (<@${bumped.captainId}>)` : ''}` : '';
    if (bumped && bumped.captainId) extraUsers.push(bumped.captainId);
    await answer(`✅ <@${uid}> تم تسجيل **${team}**\n🎟️ سلوتك رقم **${res.slot}**${movedText(res.moved)}${bumpText}`, extraUsers);
    await setEntryReaction(message.guild, d, entry, 'accepted');
    if (d.slotRules.acceptRoleId && message.member) {
      await message.member.roles
        .add(d.slotRules.acceptRoleId, 'تم قبوله في السلوتات')
        .catch((e) => console.error('⚠️ تعذر إعطاء رول القبول:', e.message));
    }
  } else {
    await answer(
      `⏳ <@${uid}> السلوتات اتملت، تم تسجيل **${team}** في قايمة الانتظار (رقم **${d.waitlist.length}**).\nلو حد مسح تسجيله هتدخل مكانه تلقائي.`
    );
    await setEntryReaction(message.guild, d, entry, 'waiting');
  }

  if (bumped) {
    const roleId = d.slotRules.acceptRoleId;
    if (roleId && bumped.captainId && !d.slots.some((t) => t && t.captainId === bumped.captainId)) {
      const bm = await message.guild.members.fetch(bumped.captainId).catch(() => null);
      if (bm && bm.roles.cache.has(roleId)) await bm.roles.remove(roleId, 'اتنقل لقايمة الانتظار').catch(() => null);
    }
    await setEntryReaction(message.guild, d, bumped, 'waiting');
  }

  await refreshSlotList(message.guild);
  await maybeFull(message.guild, d);
}

handlers.slotlist = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();
  const max = slotMax(d);
  const noMentions = { parse: [] };

  if (sub === 'add') {
    const team = i.options.getString('team', true).trim().slice(0, 40);
    const captain = i.options.getUser('captain');
    const slot = i.options.getInteger('slot');

    if (d.slots.some((t) => t && normTeam(t.team) === normTeam(team))) {
      return i.editReply('❌ الفريق ده موجود بالفعل.');
    }
    const blocked = d.blacklist.find((b) => b.key === normTeam(team) && b.until > Date.now());
    if (blocked) return i.editReply(`🚫 التيم ده في البلاك ليست لحد <t:${Math.floor(blocked.until / 1000)}:F> (${blocked.reason}).`);
    const capMember = captain ? await i.guild.members.fetch(captain.id).catch(() => null) : null;
    const entry = { team, captainId: captain ? captain.id : null, priority: hasPriorityRole(d, capMember) };
    const kind = slotKind(d, entry);
    const pin = d.slotRules.pins[normTeam(team)];

    if (slot !== null) {
      if (slot > max) return i.editReply(`❌ آخر سلوت هو ${max}.`);
      if (pin && slot !== pin.slot) return i.editReply(`❌ الفريق ده متثبت في سلوت ${pin.slot}.`);
    }

    // الفريق المتثبت أو من غير سلوت محدد: التوزيع حسب الأولويات. غير كده: السلوت المحدد بالظبط
    if (kind === 'pinned' || slot === null) {
      const res = placeEntry(d, entry);
      if (!res) return i.editReply('❌ السلوتات كلها اتملت.');
      save();
      await refreshSlotList(i.guild);
      await maybeFull(i.guild, d);
      return i.editReply({
        content: `✅ تم إضافة **${team}** في السلوت رقم ${res.slot}${movedText(res.moved)}`,
        allowedMentions: noMentions,
      });
    }
    if ((d.lockedSlots || []).includes(slot)) return i.editReply('🔒 السلوت ده مقفول. افتحه بـ /slotlock الأول.');
    if (d.slots[slot - 1]) return i.editReply('❌ السلوت ده مشغول.');
    padSlots(d, slot);
    d.slots[slot - 1] = entry;
    save();
    await refreshSlotList(i.guild);
    await maybeFull(i.guild, d);
    return i.editReply({ content: `✅ تم إضافة **${team}** في السلوت رقم ${slot}`, allowedMentions: noMentions });
  }

  if (sub === 'remove') {
    const slot = i.options.getInteger('slot', true);
    const removed = d.slots[slot - 1];
    if (!removed) return i.editReply('❌ مفيش فريق في السلوت ده.');
    await removeEntry(i.guild, d, slot - 1);
    save();
    await promoteWaitlist(i.guild, d);
    await refreshSlotList(i.guild);
    return i.editReply({ content: `✅ تم حذف **${removed.team}** من السلوت ${slot}`, allowedMentions: noMentions });
  }

  if (sub === 'swap') {
    const a = i.options.getInteger('slot_a', true);
    const b = i.options.getInteger('slot_b', true);
    if (a === b) return i.editReply('❌ اختار سلوتين مختلفين.');
    if (a > max || b > max) return i.editReply(`❌ آخر سلوت هو ${max}.`);
    padSlots(d, Math.max(a, b));
    if (!d.slots[a - 1] && !d.slots[b - 1]) return i.editReply('❌ السلوتين فاضيين.');

    [d.slots[a - 1], d.slots[b - 1]] = [d.slots[b - 1], d.slots[a - 1]];
    const broken = [a, b]
      .map((n) => d.slots[n - 1])
      .filter(Boolean)
      .find((e) => {
        const pin = d.slotRules.pins[normTeam(e.team)];
        return pin && d.slots.indexOf(e) + 1 !== pin.slot;
      });
    if (broken) {
      [d.slots[a - 1], d.slots[b - 1]] = [d.slots[b - 1], d.slots[a - 1]]; // رجّعها
      return i.editReply(`❌ **${broken.team}** متثبت في سلوت ${d.slotRules.pins[normTeam(broken.team)].slot}.`);
    }
    save();
    await refreshSlotList(i.guild);
    return i.editReply(`🔄 تم تبديل السلوت ${a} مع السلوت ${b}.`);
  }

  if (sub === 'waitremove') {
    const pos = i.options.getInteger('position', true);
    const w = d.waitlist[pos - 1];
    if (!w) return i.editReply('❌ مفيش فريق في الترتيب ده في قايمة الانتظار.');
    d.waitlist.splice(pos - 1, 1);
    await deleteLogoEmoji(i.guild, w);
    save();
    await refreshSlotList(i.guild);
    return i.editReply({ content: `✅ تم حذف **${w.team}** من قايمة الانتظار.`, allowedMentions: noMentions });
  }

  if (sub === 'clear') {
    await clearAllSlots(i.guild, d);
    save();
    await refreshSlotList(i.guild);
    return i.editReply('✅ تم مسح قايمة السلوتات.');
  }

  if (!d.slots.some(Boolean)) return i.editReply('القايمة فاضية.');
  return i.editReply({ embeds: [buildSlotEmbed(d, i.guild)], allowedMentions: noMentions });
};

// بيشيل فريق من مكانه ويدخّله تاني (لما قواعده تتغير)
function relocateTeam(d, key) {
  const idx = d.slots.findIndex((t) => t && normTeam(t.team) === key);
  if (idx < 0) return null;
  const entry = d.slots[idx];
  d.slots[idx] = null;
  const res = placeEntry(d, entry);
  if (!res) {
    d.slots[idx] = entry;
    return null;
  }
  return res;
}

handlers.slotsetup = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();
  const rules = d.slotRules;

  if (sub === 'set') {
    const ch = i.options.getChannel('channel', true);
    const listCh = i.options.getChannel('list_channel');
    const maxSlots = i.options.getInteger('max_slots') ?? DEFAULT_SLOT_MAX;
    const deleteMessage = i.options.getBoolean('delete_message') ?? false;

    if (d.slots.some((t, idx) => t && idx + 1 > maxSlots)) {
      return i.editReply('❌ فيه فرق في سلوتات أكبر من الرقم ده. امسحهم أو اختار رقم أكبر.');
    }
    const sameList = d.slotSetup && listCh && d.slotSetup.listChannelId === listCh.id;
    d.slotSetup = {
      channelId: ch.id,
      max: maxSlots,
      listChannelId: listCh ? listCh.id : null,
      listMessageId: sameList ? d.slotSetup.listMessageId : null,
      deleteMessage,
    };
    save();
    await promoteWaitlist(i.guild, d);
    await refreshSlotList(i.guild);
    return i.editReply(
      `✅ التسجيل شغال في <#${ch.id}>\n` +
        `🎟️ السلوتات من 2 إلى ${maxSlots} (سلوت 1 بيفضل فاضي)\n` +
        `${listCh ? `📋 القايمة بتتحدّث في <#${listCh.id}>` : '📋 مفيش روم قايمة (استخدم /slotlist list)'}`
    );
  }

  if (sub === 'pin') {
    const team = i.options.getString('team', true).trim();
    const slot = i.options.getInteger('slot', true);
    const key = normTeam(team);
    if (!key) return i.editReply('❌ اسم الفريق غير صحيح.');
    if (slot > slotMax(d)) return i.editReply(`❌ آخر سلوت هو ${slotMax(d)}.`);
    rules.pins[key] = { name: team, slot };
    const res = relocateTeam(d, key);
    save();
    await refreshSlotList(i.guild);
    return i.editReply({
      content: `📌 **${team}** متثبت في سلوت ${slot}${res ? ` (اتنقل لسلوت ${res.slot})${movedText(res.moved)}` : ''}`,
      allowedMentions: { parse: [] },
    });
  }

  if (sub === 'unpin') {
    const team = i.options.getString('team', true).trim();
    const key = normTeam(team);
    if (!rules.pins[key]) return i.editReply('❌ الفريق ده مش متثبت.');
    delete rules.pins[key];
    save();
    return i.editReply({ content: `✅ تم إلغاء تثبيت **${team}**`, allowedMentions: { parse: [] } });
  }

  if (sub === 'priority_add' || sub === 'priority_remove') {
    const team = (i.options.getString('team') || '').trim();
    const role = i.options.getRole('role');
    if (!team && !role) return i.editReply('❌ حدد فريق أو رول.');
    const adding = sub === 'priority_add';
    const notes = [];

    if (team) {
      const key = normTeam(team);
      const has = rules.priorityTeams.findIndex((t) => normTeam(t) === key);
      if (adding && has < 0) {
        rules.priorityTeams.push(team);
        const res = relocateTeam(d, key);
        notes.push(`⭐ فريق **${team}**${res ? ` (اتنقل لسلوت ${res.slot})${movedText(res.moved)}` : ''}`);
      } else if (!adding && has >= 0) {
        rules.priorityTeams.splice(has, 1);
        notes.push(`فريق **${team}**`);
      }
    }
    if (role) {
      const has = rules.priorityRoles.indexOf(role.id);
      if (adding && has < 0) {
        rules.priorityRoles.push(role.id);
        notes.push(`⭐ رول <@&${role.id}> (يسري على التسجيلات الجاية)`);
      } else if (!adding && has >= 0) {
        rules.priorityRoles.splice(has, 1);
        notes.push(`رول <@&${role.id}>`);
      }
    }
    if (!notes.length) return i.editReply(adding ? 'ℹ️ موجودين بالفعل.' : '❌ مش موجودين في الأولوية.');
    save();
    await refreshSlotList(i.guild);
    return i.editReply({
      content: `${adding ? '✅ أولوية لـ' : '✅ تم إلغاء الأولوية عن'}:\n${notes.join('\n')}`,
      allowedMentions: { parse: [] },
    });
  }

  if (sub === 'limit') {
    rules.defaultLimit = i.options.getInteger('count', true);
    save();
    return i.editReply(`✅ أي عضو يقدر يسجل ${rules.defaultLimit} مرة (إلا لو روله ليه حد تاني).`);
  }

  if (sub === 'limit_role') {
    const role = i.options.getRole('role', true);
    const count = i.options.getInteger('count', true);
    rules.roleLimits[role.id] = count;
    save();
    return i.editReply({ content: `✅ اللي معاه <@&${role.id}> يسجل ${count} مرة.`, allowedMentions: { parse: [] } });
  }

  if (sub === 'limit_role_remove') {
    const role = i.options.getRole('role', true);
    if (!rules.roleLimits[role.id]) return i.editReply('❌ الرول ده ملوش حد خاص.');
    delete rules.roleLimits[role.id];
    save();
    return i.editReply({ content: `✅ تم إلغاء الحد الخاص بـ <@&${role.id}>`, allowedMentions: { parse: [] } });
  }

  if (sub === 'blocked_add' || sub === 'blocked_remove') {
    const role = i.options.getRole('role', true);
    const idx = rules.blockedRoles.indexOf(role.id);
    if (sub === 'blocked_add') {
      if (idx >= 0) return i.editReply('ℹ️ الرول ده مرفوض بالفعل.');
      rules.blockedRoles.push(role.id);
    } else {
      if (idx < 0) return i.editReply('❌ الرول ده مش في قايمة المرفوضين.');
      rules.blockedRoles.splice(idx, 1);
    }
    save();
    return i.editReply({
      content: sub === 'blocked_add' ? `🚫 اللي معاه <@&${role.id}> تسجيله مش هيتقبل.` : `✅ تم إلغاء رفض <@&${role.id}>`,
      allowedMentions: { parse: [] },
    });
  }

  if (sub === 'accept_role') {
    const role = i.options.getRole('role');
    rules.acceptRoleId = role ? role.id : null;
    save();
    return i.editReply({
      content: role ? `✅ أي حد يتقبل هياخد <@&${role.id}> (وبيتشال لو تسجيله اتمسح).` : '✅ تم إلغاء رول القبول.',
      allowedMentions: { parse: [] },
    });
  }

  if (sub === 'number_emojis') {
    const ne = rules.numberEmojis;
    ne.enabled = i.options.getBoolean('enabled', true);
    const pre = i.options.getString('prefix');
    if (pre !== null) ne.prefix = /^(off|none)$/i.test(pre.trim()) ? '' : pre.trim();
    for (const t of d.slots) if (t) t.numSlot = null; // نعيد المزامنة
    save();
    await refreshSlotList(i.guild);
    const found = numberEmojiMap(i.guild, ne).size;
    return i.editReply(
      ne.enabled
        ? `✅ رياكت رقم السلوت شغال. لقيت ${found} إيموجي أرقام في السيرفر${ne.prefix ? ` (بادئة: ${ne.prefix})` : ''}. اللي ملوش إيموجي بيتحط له رقم عادي.`
        : '✅ رياكت رقم السلوت اتقفل (واتشال من الرسايل).'
    );
  }

  if (sub === 'number_emoji') {
    const slot = i.options.getInteger('slot', true);
    const raw = i.options.getString('emoji', true).trim();
    if (/^(off|none)$/i.test(raw)) delete rules.numberEmojis.custom[slot];
    else {
      const e = resolveEmoji(raw, i.guild);
      if (!e) return i.editReply('❌ الإيموجي غير صحيح.');
      rules.numberEmojis.custom[slot] = e;
    }
    for (const t of d.slots) if (t) t.numSlot = null;
    save();
    await refreshSlotList(i.guild);
    return i.editReply(`✅ تم حفظ إيموجي السلوت ${slot}.`);
  }

  if (sub === 'on_full') {
    rules.fullAction = i.options.getString('action', true);
    save();
    if (rules.fullAction === 'waitlist') await promoteWaitlist(i.guild, d);
    return i.editReply(
      rules.fullAction === 'close'
        ? '✅ لما القايمة تكمل: التسجيل هيتقفل مع الروم وتتبعت الرسالة والليست.'
        : '✅ التسجيل هيفضل مفتوح. اللي يسجل بعد اكتمال القايمة بيدخل قايمة انتظار، ولو حد مسح تسجيله اللي بعده يدخل مكانه.'
    );
  }

  if (sub === 'emojis') {
    const accRaw = (i.options.getString('accepted') || '').trim();
    const fullRaw = (i.options.getString('full') || '').trim();
    if (!accRaw && !fullRaw) return i.editReply('❌ حدد accepted أو full (اكتب off لإلغاء إيموجي).');
    const parse = (v) => (/^(off|none)$/i.test(v) ? { clear: true } : { emoji: resolveEmoji(v, i.guild) });
    const notes = [];
    if (accRaw) {
      const r = parse(accRaw);
      if (!r.clear && !r.emoji) return i.editReply('❌ إيموجي accepted غير صحيح.');
      rules.acceptEmoji = r.clear ? null : r.emoji;
      notes.push(`المقبول: ${rules.acceptEmoji || 'مفيش'}`);
    }
    if (fullRaw) {
      const r = parse(fullRaw);
      if (!r.clear && !r.emoji) return i.editReply('❌ إيموجي full غير صحيح.');
      rules.fullEmoji = r.clear ? null : r.emoji;
      notes.push(`بعد اكتمال القايمة: ${rules.fullEmoji || 'مفيش'}`);
    }
    save();
    return i.editReply(`✅ رياكت التسجيل: ${notes.join(' | ')}`);
  }

  if (sub === 'logos') {
    rules.logos = i.options.getBoolean('enabled', true);
    save();
    await refreshSlotList(i.guild);
    return i.editReply(rules.logos ? '✅ لوجو الفرق هيظهر جنب الأسماء.' : '✅ تم إخفاء اللوجو من القايمة.');
  }

  if (sub === 'full_ping') {
    rules.fullPing = i.options.getString('mode', true);
    save();
    const label = { captains: 'كباتن كل الفرق المسجلة', everyone: '@everyone', off: 'مفيش منشن' }[rules.fullPing];
    return i.editReply(`✅ لما القايمة تكمل هتتبعت الليست النهائية مع: ${label}`);
  }

  if (sub === 'full_message') {
    const text = (i.options.getString('message') || '').replace(/\\n/g, '\n').trim();
    rules.fullMessage = text || null;
    save();
    return i.editReply(text ? '✅ تم حفظ رسالة اكتمال القايمة (هتتبعت وبيتقفل التسجيل والروم).' : '✅ هيتبعت النص الافتراضي لما القايمة تكمل.');
  }

  if (sub === 'off') {
    if (!d.slotSetup) return i.editReply('❌ التسجيل مش مفعّل.');
    d.slotSetup = null;
    save();
    return i.editReply('✅ تم إيقاف التسجيل (السلوتات المسجلة فضلت زي ما هي).');
  }

  // status
  const cfg = d.slotSetup;
  const filled = d.slots.filter(Boolean).length;
  const pins = Object.values(rules.pins).map((p) => `${p.name} ← سلوت ${p.slot}`);
  const lines = [
    cfg
      ? `📍 روم التسجيل: <#${cfg.channelId}>\n🎟️ السلوتات: 2 إلى ${cfg.max} (مسجل ${filled})\n📋 روم القايمة: ${cfg.listChannelId ? `<#${cfg.listChannelId}>` : 'مفيش'}\n🗑️ مسح رسالة التسجيل: ${cfg.deleteMessage ? 'أيوه' : 'لأ'}`
      : 'التسجيل مش مفعّل.',
    `📌 المتثبتين: ${pins.length ? pins.join('، ') : 'مفيش'}`,
    `⭐ فرق الأولوية: ${rules.priorityTeams.length ? rules.priorityTeams.join('، ') : 'مفيش'}`,
    `⭐ رولات الأولوية: ${rules.priorityRoles.length ? rules.priorityRoles.map((r) => `<@&${r}>`).join(' ') : 'مفيش'}`,
    `🔁 التسجيلات المسموحة: ${rules.defaultLimit}${Object.keys(rules.roleLimits).length ? ' | ' + Object.entries(rules.roleLimits).map(([r, n]) => `<@&${r}>=${n}`).join(' ') : ''}`,
    `🚫 رولات مرفوضة: ${rules.blockedRoles.length ? rules.blockedRoles.map((r) => `<@&${r}>`).join(' ') : 'مفيش'}`,
    `🎁 رول القبول: ${rules.acceptRoleId ? `<@&${rules.acceptRoleId}>` : 'مفيش'}`,
    `🔒 رسالة اكتمال القايمة: ${rules.fullMessage ? 'محددة' : 'الافتراضية'}`,
    `🖼️ لوجو الفرق في القايمة: ${rules.logos !== false ? 'شغال' : 'مقفول'}`,
    `📣 منشن الليست النهائية: ${{ captains: 'كباتن الفرق', everyone: '@everyone', off: 'مفيش' }[rules.fullPing] || 'كباتن الفرق'}`,
    `📌 حالة التسجيل: ${cfg ? (cfg.closed ? 'مقفول 🔒' : 'مفتوح ✅') : '—'}`,
    `🔓 لما القايمة تكمل: ${rules.fullAction === 'close' ? 'يقفل التسجيل' : 'يفضل مفتوح + قايمة انتظار'} (في الانتظار: ${d.waitlist.length})`,
    `🔢 رياكت رقم السلوت: ${rules.numberEmojis.enabled ? 'شغال' : 'مقفول'}${rules.numberEmojis.prefix ? ` (بادئة: ${rules.numberEmojis.prefix})` : ''}`,
    `😀 رياكت المقبول: ${rules.acceptEmoji || 'مفيش'} | بعد اكتمال القايمة: ${rules.fullEmoji || 'مفيش'}`,
  ];
  return i.editReply({ content: lines.join('\n'), allowedMentions: { parse: [] } });
};

handlers.move = async (i) => {
  const toOpt = i.options.getChannel('to', true);
  const fromOpt = i.options.getChannel('from');
  const ids = parseIds(i.options.getString('members') || '');
  if (!fromOpt && !ids.length) return i.editReply('❌ حدد from (روم صوتي) أو members (منشن الأعضاء).');

  const dest = await i.guild.channels.fetch(toOpt.id).catch(() => null);
  if (!dest) return i.editReply('❌ تعذر الوصول للروم الصوتي.');

  const targets = new Map();
  if (fromOpt) {
    const src = await i.guild.channels.fetch(fromOpt.id).catch(() => null);
    if (src && src.members) for (const m of src.members.values()) targets.set(m.id, m);
  }
  const notFound = [];
  for (const id of ids) {
    const m = await i.guild.members.fetch(id).catch(() => null);
    if (m) targets.set(m.id, m);
    else notFound.push(id);
  }

  let moved = 0;
  const already = [];
  const notInVoice = [];
  const failed = [];
  for (const m of targets.values()) {
    if (!m.voice || !m.voice.channel) {
      notInVoice.push(m.id);
      continue;
    }
    if (m.voice.channel.id === dest.id) {
      already.push(m.id);
      continue;
    }
    try {
      await m.voice.setChannel(dest, `by ${i.user.tag}`);
      moved++;
    } catch {
      failed.push(m.id);
    }
  }

  const list = (arr) => arr.map((x) => `<@${x}>`).join(' ');
  let msg = `🔀 تم نقل **${moved}** عضو إلى <#${dest.id}>`;
  if (already.length) msg += `\nℹ️ كانوا فيه بالفعل: ${list(already)}`;
  if (notInVoice.length) msg += `\n⚠️ مش في روم صوتي: ${list(notInVoice)}`;
  if (failed.length) msg += `\n❌ فشل النقل (صلاحية Move Members أو Connect): ${list(failed)}`;
  if (notFound.length) msg += `\n❓ مش موجودين في السيرفر: ${notFound.join(' ')}`;
  if (!targets.size) msg = '❌ مفيش حد يتنقل (الروم المصدر فاضي أو المنشن غلط).';
  return i.editReply({ content: msg, allowedMentions: { parse: [] } });
};

// ======================= التيكيتات =======================
const TICKET_PERMS = [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AttachFiles, P.EmbedLinks];

const isTicketStaff = (i, d) =>
  !!(
    (d.tickets.panel && i.member && i.member.roles.cache.has(d.tickets.panel.staffRoleId)) ||
    (i.member && i.member.permissions && i.member.permissions.has(P.ManageChannels))
  );

async function buildTranscript(channel) {
  const msgs = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  if (!msgs) return null;
  const lines = [...msgs.values()].reverse().map((m) => {
    const files = m.attachments && m.attachments.size ? ' ' + [...m.attachments.values()].map((a) => a.url).join(' ') : '';
    return `[${new Date(m.createdTimestamp).toISOString()}] ${m.author.tag}: ${m.content}${files}`;
  });
  return Buffer.from(lines.join('\n') || '(فاضي)', 'utf8');
}

async function closeTicket(guild, channel, closer, reason) {
  const d = guildData(guild.id);
  const info = d.tickets.open[channel.id];
  const cfg = d.tickets.panel;
  delete d.tickets.open[channel.id];
  save();

  if (cfg && cfg.logChannelId) {
    const log = await guild.channels.fetch(cfg.logChannelId).catch(() => null);
    if (log && log.isTextBased()) {
      const transcript = await buildTranscript(channel);
      const embed = new EmbedBuilder()
        .setColor(CONFIG.FEEDBACK_COLOR)
        .setAuthor({ name: orgLabel(guild) })
        .setTitle(`🎫 تيكيت #${info ? info.number : channel.name} اتقفل`)
        .addFields(
          { name: 'صاحب التيكيت', value: info ? `<@${info.userId}>` : '—', inline: true },
          { name: 'اتقفل بواسطة', value: `<@${closer.id}>`, inline: true },
          { name: 'السبب', value: reason || 'بدون سبب' }
        )
        .setFooter({ text: formatNow() });
      await log
        .send({
          embeds: [embed],
          files: transcript ? [new AttachmentBuilder(transcript, { name: `ticket-${info ? info.number : 'log'}.txt` })] : [],
          allowedMentions: { parse: [] },
        })
        .catch((e) => console.error('⚠️ تعذر إرسال سجل التيكيت:', e.message));
    }
  }
  setTimeout(() => channel.delete(`تيكيت اتقفل بواسطة ${closer.tag}`).catch(() => null), 5000);
}

async function openTicket(i) {
  const d = guildData(i.guild.id);
  const cfg = d.tickets.panel;
  const say = (content) => i.reply({ content, flags: MessageFlags.Ephemeral });
  if (!cfg) return say('❌ نظام التيكيتات مش متفعل.');

  // نظّف التيكيتات اللي رومها اتمسح
  for (const cid of Object.keys(d.tickets.open)) if (!i.guild.channels.cache.has(cid)) delete d.tickets.open[cid];
  const mine = Object.entries(d.tickets.open).filter(([, t]) => t.userId === i.user.id);
  if (mine.length >= cfg.maxOpen) return say(`❌ عندك تيكيت مفتوح بالفعل: <#${mine[0][0]}>`);

  await i.deferReply({ flags: MessageFlags.Ephemeral });
  d.tickets.counter += 1;
  const num = String(d.tickets.counter).padStart(4, '0');
  const channel = await i.guild.channels.create({
    name: `ticket-${num}`,
    type: ChannelType.GuildText,
    parent: cfg.categoryId || undefined,
    topic: `ticket-owner:${i.user.id}`,
    permissionOverwrites: [
      { id: i.guild.id, deny: [P.ViewChannel] },
      { id: i.user.id, allow: TICKET_PERMS },
      { id: cfg.staffRoleId, allow: [...TICKET_PERMS, P.ManageMessages] },
      { id: client.user.id, allow: [...TICKET_PERMS, P.ManageChannels] },
    ],
    reason: `تيكيت ${i.user.tag}`,
  });
  d.tickets.open[channel.id] = { userId: i.user.id, number: num, at: Date.now() };
  save();

  const embed = new EmbedBuilder()
    .setColor(CONFIG.FEEDBACK_COLOR)
    .setAuthor({ name: orgLabel(i.guild) })
    .setTitle(`🎫 تيكيت #${num}`)
    .setDescription(cfg.welcome || 'اكتب مشكلتك أو طلبك هنا وفريق الدعم هيرد عليك. لما تخلص اضغط إغلاق.');
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ticket:close').setLabel('إغلاق التيكيت').setEmoji('🔒').setStyle(ButtonStyle.Danger)
  );
  await channel.send({
    content: `<@${i.user.id}> <@&${cfg.staffRoleId}>`,
    embeds: [embed],
    components: [row],
    allowedMentions: { users: [i.user.id], roles: [cfg.staffRoleId] },
  });
  return i.editReply(`✅ تم فتح التيكيت: <#${channel.id}>`);
}

async function closeTicketFromButton(i) {
  const d = guildData(i.guild.id);
  const info = d.tickets.open[i.channel.id];
  const say = (content) => i.reply({ content, flags: MessageFlags.Ephemeral });
  if (!info) return say('❌ ده مش تيكيت مفتوح.');
  if (info.userId !== i.user.id && !isTicketStaff(i, d)) return say('❌ مش مسموح لك تقفل التيكيت ده.');
  await i.reply('🔒 هيتقفل التيكيت بعد 5 ثواني...');
  await closeTicket(i.guild, i.channel, i.user, null);
}

async function handleButton(i) {
  try {
    if (i.customId.startsWith('music:')) await handleMusicButton(i);
    else if (i.customId === 'gw:join') await handleGiveawayButton(i);
    else if (i.customId === 'ticket:open') await openTicket(i);
    else if (i.customId === 'roomrole:ok' || i.customId === 'roomrole:no') await handleRoomRoleButton(i);
    else if (i.customId === 'rc:go') await handleRollCallButton(i);
    else if (i.customId === 'report:ok' || i.customId === 'report:no') await handleReportButton(i);
    else if (i.customId === 'checkin:ok') await handleCheckinButton(i);
    else if (i.customId === 'ticket:close') await closeTicketFromButton(i);
  } catch (err) {
    console.error(`❌ خطأ في الزر ${i.customId}:`, err);
    const msg =
      err.code === 50013 ? '❌ البوت ناقصه صلاحية (إدارة الرومات).' : `❌ حصل خطأ: ${String(err.message || err).slice(0, 150)}`;
    if (i.deferred || i.replied) await i.editReply(msg).catch(() => null);
    else await i.reply({ content: msg, flags: MessageFlags.Ephemeral }).catch(() => null);
  }
}

handlers.ticket = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();

  if (sub === 'setup') {
    if (i.memberPermissions && !i.memberPermissions.has(P.ManageGuild)) return i.editReply('❌ محتاج صلاحية Manage Server.');
    const channel = i.options.getChannel('channel', true);
    const staff = i.options.getRole('staff_role', true);
    const category = i.options.getChannel('category');
    const logCh = i.options.getChannel('log_channel');
    const fix = (v) => (v || '').replace(/\\n/g, '\n').trim();

    const cfg = {
      channelId: channel.id,
      staffRoleId: staff.id,
      categoryId: category ? category.id : null,
      logChannelId: logCh ? logCh.id : null,
      maxOpen: i.options.getInteger('max_open') ?? 1,
      welcome: fix(i.options.getString('welcome')) || null,
    };
    const target = await i.guild.channels.fetch(channel.id).catch(() => null);
    if (!target || !target.isTextBased()) return i.editReply('❌ تعذر الوصول لروم اللوحة.');

    const embed = new EmbedBuilder()
      .setColor(CONFIG.FEEDBACK_COLOR)
      .setAuthor({ name: orgLabel(i.guild) })
      .setTitle(fix(i.options.getString('title')) || '🎫 الدعم الفني')
      .setDescription(fix(i.options.getString('description')) || 'محتاج مساعدة؟ اضغط الزر تحت لفتح تيكيت وفريق الدعم هيرد عليك.');
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('ticket:open')
        .setLabel(fix(i.options.getString('button_label')) || 'فتح تيكيت')
        .setEmoji('🎫')
        .setStyle(ButtonStyle.Primary)
    );
    const payload = { embeds: [embed], components: [row] };
    const bannerAtt = i.options.getAttachment('banner');
    const bannerUrl = (i.options.getString('banner_url') || '').trim();
    if (bannerAtt) {
      if (!bannerAtt.contentType || !bannerAtt.contentType.startsWith('image/')) return i.editReply('❌ البانر لازم يكون صورة.');
      try {
        const buf = await downloadImage(bannerAtt.url);
        const bname = `ticket-banner.${detectImageExt(buf)}`;
        embed.setImage(`attachment://${bname}`);
        payload.files = [new AttachmentBuilder(buf, { name: bname })];
      } catch (e) {
        return i.editReply('❌ تعذر تحميل صورة البانر.');
      }
    } else if (bannerUrl) {
      if (!isValidUrl(bannerUrl)) return i.editReply('❌ رابط البانر مش صحيح.');
      embed.setImage(bannerUrl);
    }
    const panel = await target.send(payload);
    cfg.panelMessageId = panel.id;
    d.tickets.panel = cfg;
    save();
    return i.editReply(`✅ تم تجهيز التيكيتات في <#${channel.id}>`);
  }

  const info = d.tickets.open[i.channel && i.channel.id];
  if (!info) return i.editReply('❌ الأمر ده بيشتغل جوه روم تيكيت مفتوح.');

  if (sub === 'close') {
    if (info.userId !== i.user.id && !isTicketStaff(i, d)) return i.editReply('❌ مش مسموح لك تقفل التيكيت ده.');
    await i.editReply('🔒 هيتقفل التيكيت بعد 5 ثواني...');
    return closeTicket(i.guild, i.channel, i.user, i.options.getString('reason'));
  }

  if (!isTicketStaff(i, d)) return i.editReply('❌ ده لفريق الدعم بس.');
  const user = i.options.getUser('member', true);
  if (sub === 'add') {
    await i.channel.permissionOverwrites.edit(user, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true, AttachFiles: true });
    return i.editReply({ content: `✅ تم إضافة <@${user.id}> للتيكيت.`, allowedMentions: { parse: [] } });
  }
  await i.channel.permissionOverwrites.delete(user);
  return i.editReply({ content: `✅ تم إزالة <@${user.id}> من التيكيت.`, allowedMentions: { parse: [] } });
};

// ======================= البلاك ليست =======================
function buildBlacklistEmbed(guild, b, ended) {
  const unix = Math.floor(b.until / 1000);
  const embed = new EmbedBuilder()
    .setColor(ended ? 0x95a5a6 : 0xed4245)
    .setAuthor({ name: orgLabel(guild) })
    .setTitle(ended ? '✅ BLACKLIST ENDED' : '🚫 BLACKLIST')
    .addFields(
      { name: '👥 Team', value: b.team, inline: true },
      { name: '⏳ المدة', value: b.durationText, inline: true },
      { name: ended ? '📅 انتهت' : '📅 تنتهي', value: `<t:${unix}:F>\n<t:${unix}:R>`, inline: true },
      { name: '📝 السبب', value: b.reason }
    )
    .setFooter({ text: `By ${b.byName} • ${formatNow()}` });
  if (b.memberIds && b.memberIds.length) {
    embed.addFields({ name: '👤 الأعضاء', value: b.memberIds.map((id) => `<@${id}>`).join(' ').slice(0, 1000) });
  }
  if (b.roleId) {
    embed.addFields({ name: '🎭 الرول', value: ended ? `<@&${b.roleId}> (اتشال)` : `<@&${b.roleId}> (بيتشال أوتوماتيك لما المدة تخلص)` });
  }
  return embed;
}

async function endBlacklistMessage(guild, b) {
  if (!b.channelId || !b.messageId) return;
  const ch = await guild.channels.fetch(b.channelId).catch(() => null);
  if (!ch || !ch.isTextBased()) return;
  const msg = await ch.messages.fetch(b.messageId).catch(() => null);
  if (msg) await msg.edit({ embeds: [buildBlacklistEmbed(guild, b, true)], allowedMentions: { parse: [] } }).catch(() => null);
}

let checkingBlacklist = false;
async function checkBlacklist() {
  if (checkingBlacklist) return;
  checkingBlacklist = true;
  try {
    const now = Date.now();
    for (const [guildId, d] of Object.entries(db)) {
      if (!Array.isArray(d.blacklist) || !d.blacklist.length) continue;
      const guild = client.guilds.cache.get(guildId);
      if (!guild) continue;
      const due = d.blacklist.filter((b) => b.until <= now);
      if (!due.length) continue;
      d.blacklist = d.blacklist.filter((b) => b.until > now);
      save();
      for (const b of due) await endBlacklistMessage(guild, b); // الرول بيتشال من نظام الرولات المؤقتة
    }
  } catch (e) {
    console.error('⚠️ خطأ في البلاك ليست:', e);
  } finally {
    checkingBlacklist = false;
  }
}

handlers.scrimblacklist = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();

  if (sub === 'add') {
    const team = i.options.getString('team', true).trim().slice(0, 40);
    const key = normTeam(team);
    if (!key) return i.editReply('❌ اسم التيم غير صحيح.');
    const reason = i.options.getString('reason', true).trim().slice(0, 500);
    const duration = i.options.getInteger('duration', true);
    const unit = i.options.getString('unit', true);
    const ms = duration * UNIT_MS[unit];
    if (ms > 365 * UNIT_MS.days) return i.editReply('❌ أقصى مدة 365 يوم.');
    if (d.blacklist.some((b) => b.key === key && b.until > Date.now())) {
      return i.editReply('❌ التيم ده في البلاك ليست بالفعل (استخدم /scrimblacklist remove الأول).');
    }

    const role = i.options.getRole('role');
    const ids = parseIds(i.options.getString('members') || '');
    if (ids.length && !role) return i.editReply('❌ حدد role مع members عشان الرول يتدّى ويتشال لما المدة تخلص.');
    if (role) {
      if (role.managed || role.id === i.guild.id) return i.editReply('❌ الرول ده مينفعش يتعدل يدويًا.');
      if (!role.editable) return i.editReply('❌ رتبة البوت أقل من الرول ده أو ناقصه صلاحية.');
      if (i.user.id !== i.guild.ownerId && role.position >= i.member.roles.highest.position) {
        return i.editReply('❌ الرول ده أعلى من رتبتك أو يساويها.');
      }
    }

    const until = Date.now() + ms;
    const given = [];
    for (const id of ids) {
      const m = await i.guild.members.fetch(id).catch(() => null);
      if (!m) continue;
      try {
        if (!m.roles.cache.has(role.id)) await m.roles.add(role, `بلاك ليست: ${team}`);
        const ex = d.tempRoles.find((t) => t.userId === id && t.roleId === role.id);
        if (ex) {
          ex.expiresAt = until;
          ex.fails = 0;
        } else d.tempRoles.push({ userId: id, roleId: role.id, expiresAt: until, fails: 0 });
        given.push(id);
      } catch {
        // تجاهل اللي فشل معاه
      }
    }

    // لو التيم مسجل بالفعل في السلوتات أو الانتظار يتشال
    let removedNote = '';
    const sIdx = d.slots.findIndex((t) => t && normTeam(t.team) === key);
    const wIdx = d.waitlist.findIndex((t) => normTeam(t.team) === key);
    if (sIdx >= 0) {
      await removeEntry(i.guild, d, sIdx);
      removedNote = '\n🗑️ اتشال من السلوتات.';
    }
    if (wIdx >= 0) {
      const [w] = d.waitlist.splice(wIdx, 1);
      await deleteLogoEmoji(i.guild, w);
      removedNote += '\n🗑️ اتشال من قايمة الانتظار.';
    }

    const b = {
      id: Date.now().toString(36),
      team,
      key,
      reason,
      at: Date.now(),
      until,
      durationText: `${duration} ${UNIT_AR[unit]}`,
      roleId: role ? role.id : null,
      memberIds: given,
      byName: (i.member && i.member.displayName) || i.user.username,
      channelId: null,
      messageId: null,
    };

    const picked = i.options.getChannel('channel');
    const ch = picked ? await i.guild.channels.fetch(picked.id).catch(() => null) : i.channel;
    if (ch && ch.isTextBased()) {
      const sent = await ch.send({ embeds: [buildBlacklistEmbed(i.guild, b, false)], allowedMentions: { parse: [] } }).catch(() => null);
      if (sent) {
        b.channelId = ch.id;
        b.messageId = sent.id;
      }
    }
    d.blacklist.push(b);
    save();
    if (sIdx >= 0) await promoteWaitlist(i.guild, d);
    if (sIdx >= 0 || wIdx >= 0) await refreshSlotList(i.guild);
    const unix = Math.floor(until / 1000);
    return i.editReply(`🚫 **${team}** في البلاك ليست لحد <t:${unix}:F> (<t:${unix}:R>)${removedNote}`);
  }

  if (sub === 'remove') {
    const key = normTeam(i.options.getString('team', true));
    const idx = d.blacklist.findIndex((b) => b.key === key && b.until > Date.now());
    if (idx < 0) return i.editReply('❌ التيم ده مش في البلاك ليست.');
    const [b] = d.blacklist.splice(idx, 1);
    b.until = Date.now();
    // شيل الرول فورًا من الأعضاء
    for (const id of b.memberIds || []) {
      d.tempRoles = d.tempRoles.filter((t) => !(t.userId === id && t.roleId === b.roleId));
      const m = await i.guild.members.fetch(id).catch(() => null);
      if (m && b.roleId && m.roles.cache.has(b.roleId)) await m.roles.remove(b.roleId, 'رفع البلاك ليست').catch(() => null);
    }
    save();
    await endBlacklistMessage(i.guild, b);
    return i.editReply(`✅ تم رفع البلاك ليست عن **${b.team}**.`);
  }

  const active = d.blacklist.filter((b) => b.until > Date.now());
  if (!active.length) return i.editReply('مفيش تيمات في البلاك ليست.');
  const lines = active.map((b) => `• **${b.team}** — لحد <t:${Math.floor(b.until / 1000)}:R> — ${b.reason}`);
  return i.editReply({ content: lines.join('\n').slice(0, 1900), allowedMentions: { parse: [] } });
};

// ======================= مزوّد الذكاء الاصطناعي (Gemini / Claude) =======================
const AI_MODEL = process.env.AI_MODEL || 'claude-haiku-5-5';

// المزوّد: Gemini (مجاني بحدود) أو Claude. بيتحدد من AI_PROVIDER، وإلا اللي مفتاحه موجود في .env
function aiProvider() {
  const forced = String(process.env.AI_PROVIDER || '').toLowerCase();
  if (forced === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (forced === 'claude' && process.env.ANTHROPIC_API_KEY) return 'claude';
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.ANTHROPIC_API_KEY) return 'claude';
  return null;
}

const GEMINI_DEFAULT_MODEL = 'gemini-3.8-flash';
let geminiModelCache = null;

function geminiRequest(model, system, question, signal, opts = {}) {
  const parts = [{ text: question }, ...(opts.images || []).map((im) => ({ inlineData: { mimeType: im.mime, data: im.data } }))];
  const generationConfig = { maxOutputTokens: opts.maxTokens || 1500, temperature: opts.temperature ?? 0.4 };
  if (opts.json) generationConfig.responseMimeType = 'application/json';
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts }],
      generationConfig,
    }),
    signal,
  });
}

async function getAvailableGeminiModels(signal) {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
    headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY },
    signal,
  });
  const data = await res.json().catch(() => ({}));
  return (data.models || [])
    .filter(
      (m) =>
        (m.supportedGenerationMethods || []).includes('generateContent') &&
        /gemini/i.test(m.name) &&
        !/(image|tts|live|audio|embedding|robotics|computer|veo|imagen)/i.test(m.name)
    )
    .map((m) => String(m.name).replace(/^models\//, ''))
    .sort((x, y) => {
      const xf = /flash/i.test(x) ? 1 : 0;
      const yf = /flash/i.test(y) ? 1 : 0;
      if (xf !== yf) return yf - xf;
      return y.localeCompare(x, 'en', { numeric: true });
    });
}

async function askGemini(system, question, signal, opts = {}) {
  const preferred = process.env.GEMINI_MODEL || geminiModelCache || GEMINI_DEFAULT_MODEL;
  const candidates = [preferred];
  if (!process.env.GEMINI_MODEL) {
    const discovered = await getAvailableGeminiModels(signal).catch(() => []);
    for (const m of discovered) if (!candidates.includes(m)) candidates.push(m);
  }

  let lastErr = null;
  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    try {
      const res = await geminiRequest(model, system, question, signal, opts);
      const data = await res.json().catch(() => ({}));

      if (res.status === 429) {
        lastErr = new Error('عدّيت الحد المجاني لجوجل، جرّب بعد شوية.');
        continue;
      }

      const errMsg = (data.error && data.error.message) || `HTTP ${res.status}`;
      if (!res.ok) {
        const err = new Error(errMsg);
        lastErr = err;
        if (
          i < candidates.length - 1 &&
          (res.status === 404 || res.status === 503 || res.status === 500 || /high demand|overloaded|not found|unsupported/i.test(errMsg))
        ) {
          continue;
        }
        throw err;
      }

      geminiModelCache = model;
      const cand = data.candidates && data.candidates[0];
      const text = ((cand && cand.content && cand.content.parts) || [])
        .filter((x) => x.text && !x.thought)
        .map((x) => x.text)
        .join('\n')
        .trim();
      if (!text) {
        const why = data.promptFeedback && data.promptFeedback.blockReason;
        throw new Error(why ? `الرد اتحجب (${why})` : 'الرد فاضي');
      }
      return text;
    } catch (err) {
      if (err && err.name === 'AbortError') throw err;
      lastErr = err;
      if (i < candidates.length - 1 && isRetryableAIError(err)) continue;
    }
  }
  throw lastErr || new Error('تعذر الاتصال بالنموذج حاليًا.');
}

async function askClaude(system, question, signal, opts = {}) {
  const images = opts.images || [];
  const content = images.length
    ? [...images.map((im) => ({ type: 'image', source: { type: 'base64', media_type: im.mime, data: im.data } })), { type: 'text', text: question }]
    : question;
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: AI_MODEL, max_tokens: opts.maxTokens || 1024, system, messages: [{ role: 'user', content }] }),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error && data.error.message ? data.error.message : `HTTP ${res.status}`);
  const text = (data.content || [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
  if (!text) throw new Error('الرد فاضي');
  return text;
}

// ======================= أوامر سريعة مفيدة =======================
// ======================= الموسيقى =======================
// مكتبات الصوت بتتحمّل بشكل اختياري: لو مش متثبتة، /play يرد برسالة توضيح من غير ما البوت يقع
let voice = null;
let playdl = null;
const { spawn, execFile } = require('child_process');
try {
  voice = require('@discordjs/voice');
  try {
    console.log(voice.generateDependencyReport());
  } catch {}
} catch {
  console.warn('⚠️ مكتبات الموسيقى مش متثبتة — أمر /play مش هيشتغل. شغّل: npm i @discordjs/voice opusscript');
}
try {
  playdl = require('play-dl'); // اختياري: احتياطي لو yt-dlp مش موجود
} catch {}

const MUSIC_MISSING_MSG =
  '❌ نظام الموسيقى مش متثبت على السيرفر اللي شغّال عليه البوت.\n' +
  'ثبّت المكتبات دي جنب باقي الباكدجات وشغّل البوت من جديد:\n' +
  '`npm i @discordjs/voice opusscript` و `pkg install yt-dlp ffmpeg`';

// حالة الموسيقى لكل سيرفر: الاتصال، المشغّل، والقايمة
const musicStates = new Map();

function musicState(guildId) {
  let st = musicStates.get(guildId);
  if (!st) {
    st = {
      guild: null,
      connection: null,
      player: null,
      resource: null,
      queue: [], // [{title, url, duration, requestedBy}]
      current: null,
      volume: 100,
      textChannelId: null, // روم الطلبات عشان نعلن فيه عن الأغاني الجديدة
      idleTimer: null, // خروج من الروم بعد دقيقة سكوت (ما عدا الروم الثابت)
      rejoinTimer: null, // تأخير الرجوع للروم الثابت عشان منعملش سبام انضمام
    };
    musicStates.set(guildId, st);
  }
  return st;
}

function formatDuration(sec) {
  if (!sec || !isFinite(sec)) return 'غير معروف';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(s).padStart(2, '0')}`;
}

function musicAnnounce(guildId, text) {
  const st = musicState(guildId);
  if (!st.textChannelId) return;
  client.channels
    .fetch(st.textChannelId)
    .then((ch) => ch && ch.isTextBased() && ch.send(text))
    .catch(() => null);
}

function musicBusy(st) {
  return Boolean(
    st.current ||
      st.queue.length ||
      (st.player && st.player.state.status !== voice.AudioPlayerStatus.Idle)
  );
}

function hookVoiceConnection(guild, connection) {
  if (connection.__negativHooked) return;
  connection.__negativHooked = true;
  connection.on('stateChange', (o, n) => console.log(`🔊 [صوت ${guild.name}] ${o.status} → ${n.status}`));
  connection.on('error', (e) => console.error(`⚠️ [صوت ${guild.name}] error:`, e && e.message));
  if (process.env.VOICE_DEBUG) {
    connection.on('debug', (m) => console.log('🐞 voice:', m));
    connection.on('stateChange', (o, n) => {
      const net = n.networking;
      if (net && !net.__dbg) {
        net.__dbg = true;
        net.on('debug', (m) => console.log('🐞 net:', m));
        net.on('error', (e) => console.error('🐞 net error:', e && e.message));
        net.on('close', (c) => console.log('🐞 net close code:', c));
      }
    });
  }
  connection.on(voice.VoiceConnectionStatus.Disconnected, async () => {
    try {
      // لسه بيحاول يتصل من تاني لوحده: نستناه شوية
      await Promise.race([
        voice.entersState(connection, voice.VoiceConnectionStatus.Signalling, 5000),
        voice.entersState(connection, voice.VoiceConnectionStatus.Connecting, 5000),
      ]);
    } catch {
      // الاتصال مات تمامًا: نمسحه، ونرجع للروم الثابت لو ده كان هو
      try {
        connection.destroy();
      } catch {}
      const st = musicState(guild.id);
      if (st.connection === connection) st.connection = null;
      if (connection.joinConfig.channelId === homeVoiceId(guild.id)) ensureAutoJoin(guild);
    }
  });
  connection.on(voice.VoiceConnectionStatus.Destroyed, () => {
    const st = musicState(guild.id);
    if (st.connection === connection) st.connection = null;
  });
}

// الروم الصوتي الثابت لكل سيرفر: اللي اتحدد بـ /join (محفوظ في ملف) وإلا الافتراضي من الإعدادات
const HOME_VOICE_FILE = path.join(__dirname, 'voice-home.json');
let homeVoiceMap = {};
try {
  homeVoiceMap = JSON.parse(fs.readFileSync(HOME_VOICE_FILE, 'utf8'));
} catch {}
function homeVoiceId(guildId) {
  if (homeVoiceMap[guildId]) return homeVoiceMap[guildId];
  const g = client.guilds.cache.get(guildId);
  if (!g) return null;
  return CONFIG.AUTOJOIN_VOICE_CHANNEL_IDS.find((id) => g.channels.cache.has(id)) || null;
}
function setHomeVoice(guildId, channelId) {
  homeVoiceMap[guildId] = channelId;
  try {
    fs.writeFileSync(HOME_VOICE_FILE, JSON.stringify(homeVoiceMap, null, 2));
  } catch (e) {
    console.error('⚠️ مقدرتش أحفظ الروم الصوتي:', e.message);
  }
}

// بيستنى الاتصال يبقى Ready (30 ثانية) ولو فشل يعيد المحاولة، ويطبع حالة الاتصال بالتفصيل
async function voiceWaitReady(connection, name, retries = 1) {
  for (let n = 1; ; n++) {
    try {
      await voice.entersState(connection, voice.VoiceConnectionStatus.Ready, 30000);
      return;
    } catch (e) {
      const s = connection.state;
      console.error(
        `⚠️ [صوت ${name}] مفيش Ready (محاولة ${n}/${retries}): الحالة=${s.status}` +
          (s.networking ? ` networking=${s.networking.state && s.networking.state.code}` : '') +
          ' — لو الحالة signalling: مشكلة في الـ gateway/نسخة @discordjs/voice. لو connecting/udp: UDP محجوب أو مكتبة تشفير/DAVE ناقصة.'
      );
      if (n >= retries || s.status === voice.VoiceConnectionStatus.Destroyed) throw e;
      try {
        connection.rejoin();
      } catch {}
    }
  }
}

async function musicConnect(channel, guild) {
  const st = musicState(guild.id);
  st.guild = guild;
  if (
    st.connection &&
    st.connection.joinConfig.channelId === channel.id &&
    st.connection.state.status !== voice.VoiceConnectionStatus.Destroyed
  ) {
    return st.connection;
  }
  if (st.connection) {
    try {
      st.connection.destroy();
    } catch {}
    st.connection = null;
  }
  const connection = voice.joinVoiceChannel({
    channelId: channel.id,
    guildId: guild.id,
    adapterCreator: guild.voiceAdapterCreator,
    selfDeaf: true,
  });
  hookVoiceConnection(guild, connection);
  st.connection = connection;
  await voiceWaitReady(connection, guild.name);
  return connection;
}

// ---- yt-dlp wrapper: IPv4 + timeouts أطول + retries + تجربة JS runtime، مع لوج واضح ----
const YTDLP_BASE = ['-4', '--socket-timeout', '30', '--retries', '5', '--extractor-retries', '3'];
const YTDLP_VARIANTS = [
  [...YTDLP_BASE, '--js-runtimes', 'node'], // yt-dlp الجديد بيحتاج JS runtime ليوتيوب
  YTDLP_BASE, // لو النسخة قديمة ومفيهاش الخيار
];
function ytdlpRun(args, opts) {
  return new Promise((resolve, reject) => {
    let vi = 0;
    let tries = 0;
    const attempt = () => {
      const full = [...YTDLP_VARIANTS[vi], ...args];
      const t0 = Date.now();
      execFile('yt-dlp', full, { maxBuffer: 20 * 1024 * 1024, timeout: 120000, ...(opts || {}) }, (err, stdout, stderr) => {
        if (!err) return resolve(stdout);
        const msg = String(stderr || err.message || '');
        console.error(`⚠️ yt-dlp فشل بعد ${Math.round((Date.now() - t0) / 1000)}ث: ${msg.trim().split('\n').slice(-3).join(' | ').slice(0, 400)}`);
        if (err.code === 'ENOENT') return reject(err);
        if (/no such option|unrecognized arguments/i.test(msg) && vi < YTDLP_VARIANTS.length - 1) {
          vi++;
          return attempt();
        }
        if (++tries < 3) {
          console.error(`🔁 إعادة محاولة yt-dlp (${tries}/2)...`);
          return setTimeout(attempt, 1500);
        }
        err.message = msg.slice(-300) || err.message;
        reject(err);
      });
    };
    attempt();
  });
}

// ---- yt-dlp: بحث + بث الصوت (أثبت من play-dl على يوتيوب) ----
function ytdlpInfo(query) {
  return new Promise((resolve, reject) => {
    const isUrl = /^https?:\/\//i.test(query);
    const args = ['--no-playlist', '--no-warnings', '-j', '--skip-download'];
    args.push(isUrl ? query : `ytsearch1:${query}`);
    ytdlpRun(args).then((stdout) => {
      try {
        const line = String(stdout).trim().split('\n').filter(Boolean)[0];
        const v = JSON.parse(line);
        resolve({
          title: v.title || 'بدون عنوان',
          url: v.webpage_url || v.original_url || (isUrl ? query : `https://www.youtube.com/watch?v=${v.id}`),
          duration: v.duration || 0,
          thumbnail: v.thumbnail || null,
        });
      } catch (e) {
        reject(new Error('مفيش نتايج'));
      }
    }, reject);
  });
}

async function musicResolve(query) {
  try {
    return await ytdlpInfo(query);
  } catch (e) {
    if (e.code !== 'ENOENT' || !playdl) throw e; // yt-dlp مش متثبت: نجرّب play-dl
    const v =
      playdl.yt_validate(query) === 'video'
        ? (await playdl.video_info(query)).video_details
        : (await playdl.search(query, { limit: 1, source: { youtube: 'video' } }))[0];
    if (!v) throw new Error('مفيش نتايج');
    return { title: v.title, url: v.url, duration: v.durationInSec, thumbnail: (v.thumbnails && v.thumbnails[0] && v.thumbnails[0].url) || null };
  }
}

function musicKillProc(st) {
  if (st.proc) {
    try {
      st.proc.kill('SIGKILL');
    } catch {}
    st.proc = null;
  }
}

// بنجيب لينك الصوت المباشر من yt-dlp، وffmpeg هو اللي بيقرأه ويحوّله PCM (أثبت من تمرير yt-dlp في pipe)
function ytdlpDirectUrl(url) {
  return new Promise((resolve, reject) => {
    ytdlpRun(['--no-playlist', '--no-warnings', '-f', 'bestaudio/best', '-g', url]).then((stdout) => {
      const u = String(stdout).split('\n').map((x) => x.trim()).find((x) => /^https?:/.test(x));
      if (!u) return reject(new Error('no direct url'));
      resolve(u);
    }, reject);
  });
}

async function musicCreateResource(st, song) {
  let direct = null;
  try {
    direct = await ytdlpDirectUrl(song.url);
  } catch (e) {
    console.error('⚠️ yt-dlp -g:', String(e.message).slice(0, 200));
    if (e.code === 'ENOENT' && !playdl) throw e;
  }
  if (direct) {
    const proc = spawn(
      'ffmpeg',
      [
        '-reconnect', '1', '-reconnect_streamed', '1', '-reconnect_delay_max', '5', '-rw_timeout', '30000000',
        '-user_agent', 'Mozilla/5.0',
        '-i', direct,
        '-vn', '-loglevel', 'error',
        '-f', 's16le', '-ar', '48000', '-ac', '2', 'pipe:1',
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );
    st.proc = proc;
    let got = false;
    proc.stdout.once('data', () => (got = true));
    proc.stdout.on('error', () => {});
    proc.stderr.on('data', (d) => console.error('ffmpeg:', String(d).slice(0, 300)));
    proc.on('error', (e) => {
      if (st.proc === proc) st.failed = true;
      console.error('⚠️ ffmpeg مش شغال (pkg install ffmpeg):', e.message);
    });
    proc.on('close', (code) => {
      if (code && !got && st.proc === proc) st.failed = true;
    });
    if (proc.pid === undefined) throw Object.assign(new Error('ffmpeg not found'), { code: 'ENOENT' });
    return voice.createAudioResource(proc.stdout, { inputType: voice.StreamType.Raw, inlineVolume: true });
  }
  if (!playdl) throw new Error('yt-dlp failed');
  const s = await playdl.stream(song.url);
  return voice.createAudioResource(s.stream, {
    inputType: s.type === 'opus' ? voice.StreamType.Opus : voice.StreamType.Arbitrary,
    inlineVolume: true,
  });
}

// ---- لوحة التحكم (Embed + أزرار) ----
const LOOP_LABEL = { off: 'مقفول', track: 'الأغنية', queue: 'القايمة' };

function musicPanel(st, guild) {
  const song = st.current;
  const paused = st.player && st.player.state.status === voice.AudioPlayerStatus.Paused;
  const embed = new EmbedBuilder().setColor(CONFIG.FEEDBACK_COLOR).setAuthor({ name: orgLabel(guild) });
  if (song) {
    embed
      .setTitle(paused ? '⏸️ متوقفة مؤقتًا' : '🎶 بتتشغل دلوقتي')
      .setDescription(`[${song.title}](${song.url})`)
      .addFields(
        { name: 'المدة', value: formatDuration(song.duration), inline: true },
        { name: 'طلبها', value: `<@${song.requestedBy}>`, inline: true },
        { name: 'الصوت', value: `${st.volume}%`, inline: true },
        { name: 'التكرار', value: LOOP_LABEL[st.loop || 'off'], inline: true },
        { name: 'في القايمة', value: `${st.queue.length} أغنية`, inline: true }
      );
    if (song.thumbnail) embed.setThumbnail(song.thumbnail);
  } else {
    embed.setTitle('⏹️ الموسيقى واقفة').setDescription('مفيش أغنية شغالة. استخدم `/play song` عشان تشغّل.');
  }
  const btn = (id, emoji, style = ButtonStyle.Secondary, disabled = false) =>
    new ButtonBuilder().setCustomId(`music:${id}`).setEmoji(emoji).setStyle(style).setDisabled(disabled);
  const off = !song;
  const row1 = new ActionRowBuilder().addComponents(
    btn('toggle', paused ? '▶️' : '⏸️', ButtonStyle.Primary, off),
    btn('prev', '⏮️', ButtonStyle.Secondary, off),
    btn('skip', '⏭️', ButtonStyle.Secondary, off),
    btn('loop', '🔁', st.loop && st.loop !== 'off' ? ButtonStyle.Success : ButtonStyle.Secondary, off),
    btn('stop', '⏹️', ButtonStyle.Danger, off)
  );
  const row2 = new ActionRowBuilder().addComponents(
    btn('voldown', '🔉', ButtonStyle.Secondary, off),
    btn('volup', '🔊', ButtonStyle.Secondary, off),
    btn('shuffle', '🔀', ButtonStyle.Secondary, off || st.queue.length < 2),
    btn('queue', '📜'),
    btn('clear', '🗑️', ButtonStyle.Secondary, !st.queue.length)
  );
  return { embeds: [embed], components: [row1, row2] };
}

// بيبعت لوحة جديدة في روم الطلبات ويمسح القديمة
async function musicSendPanel(guild) {
  const st = musicState(guild.id);
  if (!st.textChannelId) return;
  try {
    const ch = await client.channels.fetch(st.textChannelId);
    if (!ch || !ch.isTextBased()) return;
    if (st.panelMsg) st.panelMsg.delete().catch(() => null);
    st.panelMsg = await ch.send(musicPanel(st, guild));
  } catch (e) {
    console.error('⚠️ تعذر إرسال لوحة الموسيقى:', e.message);
  }
}

function musicRefreshPanel(guild) {
  const st = musicState(guild.id);
  if (st.panelMsg) st.panelMsg.edit(musicPanel(st, guild)).catch(() => null);
}

function musicPlayer(guild) {
  const st = musicState(guild.id);
  if (st.player) return st.player;
  const player = voice.createAudioPlayer({ behaviors: { noSubscriber: voice.NoSubscriberBehavior.Play } });
  player.on(voice.AudioPlayerStatus.Idle, () => {
    const prev = st.current;
    st.current = null;
    st.resource = null;
    musicKillProc(st);
    if (prev && !st.failed && !st.skipping) {
      if (st.loop === 'track') st.queue.unshift(prev);
      else if (st.loop === 'queue') st.queue.push(prev);
    }
    if (prev && !st.failed) st.history = prev;
    st.skipping = false;
    st.failed = false;
    musicPlayNext(guild).catch((e) => console.error('⚠️ خطأ في تشغيل الأغنية التالية:', e.message));
  });
  player.on('error', (e) => {
    console.error('⚠️ خطأ في مشغّل الموسيقى:', e.message, e.resource && e.resource.metadata ? '' : '');
    st.failed = true;
    if (st.current) musicAnnounce(guild.id, `⚠️ حصل خطأ أثناء تشغيل **${st.current.title}** — جاري التخطي.`);
    // الانتقال للأغنية اللي بعدها بيحصل في حدث Idle
  });
  st.player = player;
  return player;
}

async function musicPlayNext(guild) {
  const st = musicState(guild.id);
  const song = st.queue.shift();
  if (!song) {
    st.current = null;
    musicRefreshPanel(guild);
    // القايمة خلصت: نسيب الروم بعد دقيقة سكوت، إلا لو ده الروم الثابت اللي البوت مفروض يفضل فيه
    clearTimeout(st.idleTimer);
    st.idleTimer = null;
    if (st.connection && st.connection.joinConfig.channelId !== homeVoiceId(guild.id)) {
      st.idleTimer = setTimeout(() => musicLeave(guild.id), 60 * 1000);
    }
    return;
  }
  st.current = song;
  try {
    musicKillProc(st);
    const resource = await musicCreateResource(st, song);
    if (resource.volume) resource.volume.setVolume(st.volume / 100);
    st.resource = resource;
    st.failed = false;
    st.player.play(resource);
    await musicSendPanel(guild);
  } catch (e) {
    console.error('⚠️ فشل تشغيل الأغنية:', e.message);
    musicAnnounce(guild.id, `❌ تعذر تشغيل **${song.title}** — جاري تجربة اللي بعدها.`);
    st.current = null;
    st.resource = null;
    musicKillProc(st);
    await musicPlayNext(guild);
  }
}

// إيقاف الموسيقى ومسح القايمة. لو البوت في الروم الثابت بيفضل قاعد فيه.
function musicLeave(guildId) {
  const st = musicState(guildId);
  setTimeout(() => st.guild && musicRefreshPanel(st.guild), 300);
  clearTimeout(st.idleTimer);
  st.idleTimer = null;
  st.queue = [];
  st.current = null;
  st.resource = null;
  st.skipping = false;
  musicKillProc(st);
  try {
    st.player && st.player.stop(true);
  } catch {}
  if (st.connection && st.connection.joinConfig.channelId !== homeVoiceId(guildId)) {
    try {
      st.connection.destroy();
    } catch {}
    st.connection = null;
  }
}

// الدخول التلقائي للروم الصوتي الثابت (بعد التشغيل، بعد أي ريستارت، أو لو البوت اتفصل/اتنقل منه)
function ensureAutoJoin(guild) {
  if (!voice || !homeVoiceId(guild.id)) return;
  const st = musicState(guild.id);
  st.guild = guild;
  clearTimeout(st.rejoinTimer);
  st.rejoinTimer = setTimeout(async () => {
    try {
      const channel =
        guild.channels.cache.get(homeVoiceId(guild.id)) ||
        (await guild.channels.fetch(homeVoiceId(guild.id)).catch(() => null));
      if (!channel || (channel.type !== ChannelType.GuildVoice && channel.type !== ChannelType.GuildStageVoice)) {
        console.warn('⚠️ VOICE_CHANNEL_ID مش روم صوتي صحيح في السيرفر:', guild.name);
        return;
      }
      const me = guild.members.me || (await guild.members.fetchMe().catch(() => null));
      if (me && me.voice && me.voice.channelId === channel.id) return; // هو فيه أصلًا
      // لو البوت بيشغّل موسيقى في روم تاني، متنقلوش بالعافية
      if (musicBusy(st)) return;
      if (st.connection && st.connection.state.status !== voice.VoiceConnectionStatus.Destroyed) {
        try {
          st.connection.destroy();
        } catch {}
        st.connection = null;
      }
      const conn = voice.joinVoiceChannel({
        channelId: channel.id,
        guildId: guild.id,
        adapterCreator: guild.voiceAdapterCreator,
        selfDeaf: true,
      });
      hookVoiceConnection(guild, conn);
      st.connection = conn;
      await voiceWaitReady(conn, guild.name, 3);
      console.log(`🎧 البوت دخل الروم الصوتي الثابت في ${guild.name}`);
    } catch (e) {
      console.error('⚠️ خطأ في الدخول التلقائي للروم الصوتي:', e.message);
    }
  }, 3000);
}

handlers.play = async (i) => {
  if (!voice) return i.editReply(MUSIC_MISSING_MSG);
  const st = musicState(i.guild.id);
  st.guild = i.guild;
  st.textChannelId = i.channel.id;

  const channel = i.member.voice && i.member.voice.channel;
  if (!channel) return i.editReply('❌ لازم تكون في روم صوتي الأول عشان تشغّل أغاني.');
  const me = i.guild.members.me || (await i.guild.members.fetchMe().catch(() => null));
  const perms = me ? channel.permissionsFor(me) : null;
  if (!perms || !perms.has([P.Connect, P.Speak])) {
    return i.editReply('❌ البوت محتاج صلاحيتي Connect و Speak في الروم الصوتي ده.');
  }

  const query = i.options.getString('query', true).trim();
  let song = null;
  try {
    const v = await musicResolve(query);
    song = { title: v.title, url: v.url, duration: v.duration, thumbnail: v.thumbnail, requestedBy: i.user.id };
  } catch (e) {
    console.error('⚠️ بحث الموسيقى:', e.message);
    const hint = e.code === 'ENOENT' ? ' (yt-dlp مش متثبت: `pkg install yt-dlp`)' : '';
    return i.editReply(`❌ حصل خطأ أثناء البحث عن الأغنية${hint}. جرّب اسم تاني أو لينك يوتيوب مباشر.`);
  }

  clearTimeout(st.idleTimer);
  st.idleTimer = null;
  const wasIdle = !musicBusy(st);
  st.queue.push(song);
  const connection = await musicConnect(channel, i.guild);
  const player = musicPlayer(i.guild);
  connection.subscribe(player);

  if (wasIdle && player.state.status === voice.AudioPlayerStatus.Idle) {
    await musicPlayNext(i.guild).catch((e) => console.error('⚠️ خطأ في بدء التشغيل:', e.message));
    // لوحة التحكم اتبعتت في الروم، فنشيل رد الأمر عشان منكررش
    if (typeof i.deleteReply === 'function') return i.deleteReply().catch(() => null);
    return i.editReply('✅ تم.');
  }
  musicRefreshPanel(i.guild);
  const embed = new EmbedBuilder()
    .setColor(CONFIG.FEEDBACK_COLOR)
    .setAuthor({ name: orgLabel(i.guild) })
    .setTitle('📥 اتضافت لقايمة الانتظار')
    .setDescription(`[${song.title}](${song.url})`)
    .addFields(
      { name: 'المدة', value: formatDuration(song.duration), inline: true },
      { name: 'طلبها', value: `<@${song.requestedBy}>`, inline: true },
      { name: 'مكانها في القايمة', value: `#${st.queue.length}`, inline: true }
    );
  if (song.thumbnail) embed.setThumbnail(song.thumbnail);
  return i.editReply({ embeds: [embed] });
};

// أزرار لوحة التحكم
async function handleMusicButton(i) {
  const st = musicState(i.guild.id);
  const action = i.customId.slice('music:'.length);
  const reply = (content) => i.reply({ content, flags: MessageFlags.Ephemeral });
  if (!voice) return reply(MUSIC_MISSING_MSG);

  if (action === 'queue') {
    const lines = [];
    if (st.current) lines.push(`🎶 **دلوقتي:** [${st.current.title}](${st.current.url}) (${formatDuration(st.current.duration)})`);
    if (st.queue.length) {
      lines.push('\n**⏭️ الجاي:**');
      st.queue.slice(0, 15).forEach((s, n) => lines.push(`**${n + 1}.** [${s.title}](${s.url}) (${formatDuration(s.duration)}) — <@${s.requestedBy}>`));
      if (st.queue.length > 15) lines.push(`… و ${st.queue.length - 15} أغنية تانية.`);
    }
    const embed = new EmbedBuilder().setColor(CONFIG.FEEDBACK_COLOR).setTitle('🎵 قايمة الانتظار').setDescription(lines.join('\n') || 'القايمة فاضية.');
    return i.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }

  const botChannel = st.connection && st.connection.joinConfig.channelId;
  if (!i.member.voice || !i.member.voice.channelId || (botChannel && i.member.voice.channelId !== botChannel)) {
    return reply('❌ لازم تكون في نفس الروم الصوتي مع البوت عشان تتحكم.');
  }
  if (!st.player || (!st.current && !st.queue.length)) return reply('❌ مفيش موسيقى شغالة حاليًا.');

  if (action === 'toggle') {
    if (st.player.state.status === voice.AudioPlayerStatus.Paused) st.player.unpause();
    else st.player.pause();
  } else if (action === 'skip') {
    st.skipping = true;
    st.player.stop();
    return i.deferUpdate().catch(() => null);
  } else if (action === 'prev') {
    if (!st.history) return reply('❌ مفيش أغنية سابقة.');
    st.queue.unshift(st.history);
    if (st.current) st.queue.splice(1, 0, st.current); // الحالية ترجع بعد السابقة
    st.history = null;
    st.skipping = true;
    st.player.stop();
    return i.deferUpdate().catch(() => null);
  } else if (action === 'stop') {
    musicLeave(i.guild.id);
    return i.update(musicPanel(st, i.guild));
  } else if (action === 'loop') {
    st.loop = st.loop === 'track' ? 'queue' : st.loop === 'queue' ? 'off' : 'track';
  } else if (action === 'voldown' || action === 'volup') {
    st.volume = Math.max(10, Math.min(200, st.volume + (action === 'volup' ? 10 : -10)));
    if (st.resource && st.resource.volume) st.resource.volume.setVolume(st.volume / 100);
  } else if (action === 'shuffle') {
    for (let n = st.queue.length - 1; n > 0; n--) {
      const k = Math.floor(Math.random() * (n + 1));
      [st.queue[n], st.queue[k]] = [st.queue[k], st.queue[n]];
    }
  } else if (action === 'clear') {
    st.queue = [];
  }
  return i.update(musicPanel(st, i.guild));
}

function parseTeamList(text) {
  return [...new Set(String(text || '').split(/[\n,،;|]+/).map((x) => x.trim()).filter(Boolean))].slice(0, 64);
}

function shuffled(arr) {
  const a = [...arr];
  for (let n = a.length - 1; n > 0; n--) {
    const k = Math.floor(Math.random() * (n + 1));
    [a[n], a[k]] = [a[k], a[n]];
  }
  return a;
}

async function pickTextChannel(i) {
  const picked = i.options.getChannel('channel');
  const ch = picked ? await i.guild.channels.fetch(picked.id).catch(() => null) : i.channel;
  return ch && ch.isTextBased() ? ch : null;
}

handlers.join = async (i) => {
  if (!voice) return i.editReply(MUSIC_MISSING_MSG);
  const channel = i.options.getChannel('channel') || (i.member.voice && i.member.voice.channel);
  if (!channel) return i.editReply('❌ اختار روم صوتي في الأمر، أو ادخل روم صوتي الأول.');
  const me = i.guild.members.me || (await i.guild.members.fetchMe().catch(() => null));
  const perms = me ? channel.permissionsFor(me) : null;
  if (!perms || !perms.has([P.ViewChannel, P.Connect])) {
    return i.editReply('❌ البوت محتاج صلاحيتي View Channel و Connect في الروم ده.');
  }
  const st = musicState(i.guild.id);
  st.guild = i.guild;
  setHomeVoice(i.guild.id, channel.id); // يبقى هو الروم الثابت (يرجعله بعد أي ريستارت)
  const connection = await musicConnect(channel, i.guild);
  if (st.player) connection.subscribe(st.player);
  return i.editReply(`✅ البوت دخل <#${channel.id}> وهيفضل فيه، وهيرجعله تلقائي بعد أي ريستارت.`);
};

handlers.draw = async (i) => {
  const teams = parseTeamList(i.options.getString('teams', true));
  const groups = i.options.getInteger('groups', true);
  if (teams.length < groups) return i.editReply(`❌ عدد الفرق (${teams.length}) أقل من عدد الجروبات (${groups}).`);
  const ch = await pickTextChannel(i);
  if (!ch) return i.editReply('❌ تعذر الوصول إلى الروم.');
  const buckets = Array.from({ length: groups }, () => []);
  shuffled(teams).forEach((t, n) => buckets[n % groups].push(t));
  const embed = new EmbedBuilder()
    .setColor(CONFIG.FEEDBACK_COLOR)
    .setAuthor({ name: orgLabel(i.guild) })
    .setTitle('🎲 نتيجة القرعة')
    .setFooter({ text: `${teams.length} فريق • ${groups} جروب` });
  buckets.forEach((b, n) => {
    embed.addFields({ name: `Group ${String.fromCharCode(65 + n)}`, value: b.map((t, k) => `${k + 1}. ${t}`).join('\n').slice(0, 1000), inline: true });
  });
  await ch.send({ embeds: [embed], allowedMentions: { parse: [] } });
  return i.editReply(`✅ القرعة اتنشرت في <#${ch.id}>`);
};

// ترتيب البذور القياسي: 1 ضد آخر واحد، وهكذا
function bracketOrder(size) {
  let order = [1];
  while (order.length < size) {
    const total = order.length * 2 + 1;
    order = order.flatMap((x) => [x, total - x]);
  }
  return order;
}

handlers.bracket = async (i) => {
  let teams = parseTeamList(i.options.getString('teams', true));
  if (teams.length < 2) return i.editReply('❌ لازم فريقين على الأقل.');
  if (i.options.getBoolean('shuffle') !== false) teams = shuffled(teams);
  const ch = await pickTextChannel(i);
  if (!ch) return i.editReply('❌ تعذر الوصول إلى الروم.');
  let size = 2;
  while (size < teams.length) size *= 2;
  const order = bracketOrder(size);
  const lines = [];
  const byes = [];
  for (let n = 0; n < order.length; n += 2) {
    const a = teams[order[n] - 1];
    const b = teams[order[n + 1] - 1];
    if (a && b) lines.push(`**ماتش ${lines.length + 1}:** ${a} 🆚 ${b}`);
    else byes.push(a || b);
  }
  const rounds = Math.log2(size);
  const names = { 1: 'النهائي', 2: 'نصف النهائي', 3: 'ربع النهائي' };
  const embed = new EmbedBuilder()
    .setColor(CONFIG.FEEDBACK_COLOR)
    .setAuthor({ name: orgLabel(i.guild) })
    .setTitle('🏆 شجرة البطولة')
    .setDescription(`**الدور الأول${names[rounds] ? ` (${names[rounds]})` : ''}:**\n${lines.join('\n')}`.slice(0, 3900))
    .setFooter({ text: `${teams.length} فريق • ${rounds} أدوار` });
  if (byes.length) embed.addFields({ name: '⏭️ معدّي مباشرة للدور التاني (Bye)', value: byes.join('\n').slice(0, 1000) });
  await ch.send({ embeds: [embed], allowedMentions: { parse: [] } });
  return i.editReply(`✅ الشجرة اتنشرت في <#${ch.id}>`);
};

handlers.voicecheck = async (i) => {
  const d = guildData(i.guild.id);
  const picked = i.options.getChannel('channel');
  const vc = picked
    ? await i.guild.channels.fetch(picked.id).catch(() => null)
    : i.member.voice && i.member.voice.channel;
  if (!vc || !vc.members) return i.editReply('❌ اختار روم صوتي، أو ادخل روم صوتي الأول.');
  const entries = d.slots.filter((t) => t && t.captainId);
  if (!entries.length) return i.editReply('❌ مفيش كباتن مسجلين.');
  const inside = new Set(vc.members.keys());
  const here = entries.filter((t) => inside.has(t.captainId));
  const missing = entries.filter((t) => !inside.has(t.captainId));
  const embed = new EmbedBuilder()
    .setColor(CONFIG.FEEDBACK_COLOR)
    .setAuthor({ name: orgLabel(i.guild) })
    .setTitle(`🎧 فحص الروم الصوتي: ${vc.name}`)
    .addFields(
      { name: `✅ موجودين (${here.length})`, value: here.map((t) => t.team).join('، ').slice(0, 1000) || '—' },
      { name: `❌ لسه (${missing.length})`, value: missing.map((t) => `${t.team} — <@${t.captainId}>`).join('\n').slice(0, 1000) || 'الكل موجود 🎉' }
    );
  if (i.options.getBoolean('mention') && missing.length && i.channel && i.channel.isTextBased()) {
    const ids = [...new Set(missing.map((t) => t.captainId))].slice(0, 80);
    await i.channel.send({ content: `🔔 ادخلوا الروم الصوتي <#${vc.id}>\n${ids.map((id) => `<@${id}>`).join(' ')}`, allowedMentions: { users: ids } });
  }
  return i.editReply({ embeds: [embed] });
};

handlers.help = async (i) => {
  const groups = [
    ['🎮 السكريمات', ['scrim', 'open', 'close', 'scrimcancel', 'scrimdelay', 'scrimresult', 'calc', 'scrimblacklist', 'roomrole', 'confirm', 'afkcheck', 'schedule', 'mapbanner', 'scrimremind', 'nextscrim', 'team', 'roomalert', 'embed']],
    ['🎟️ السلوتات', ['slotsetup', 'slotlist', 'slotlock', 'slotcount', 'slotping', 'slotexport', 'voicecheck', 'join']],
    ['🏆 البطولات', ['draw', 'bracket']],
    ['🛡️ الإدارة', ['ban', 'unban', 'kick', 'timeout', 'untimeout', 'mute', 'unmute', 'warn', 'warnings', 'clearwarnings', 'purge', 'slowmode', 'lock', 'unlock', 'lockdown', 'automod', 'nick', 'move', 'disconnect']],
    ['🎭 الرولات', ['giverole', 'removerole', 'temprole', 'role_react', 'inrole']],
    ['⚙️ الأتمتة', ['autoreply', 'autophoto', 'autorole', 'antiraid', 'botrole', 'giveaway', 'scrimstats', 'stats', 'repeat', 'welcome', 'feedback', 'announce', 'say', 'shortcut', 'poll', 'ticket', 'autoreact']],
    ['🎵 الموسيقى', ['play']],
    ['ℹ️ معلومات', ['help', 'ping', 'userinfo', 'avatar', 'serverinfo', 'backup', 'restore', 'report']],
  ];
  const desc = new Map(commands.map((c) => [c.name, c.description]));
  const used = new Set();
  const embed = new EmbedBuilder()
    .setColor(CONFIG.FEEDBACK_COLOR)
    .setAuthor({ name: orgLabel(i.guild) })
    .setTitle('📖 أوامر البوت')
    .setFooter({ text: `${commands.length} أمر • اكتب / وابدأ اسم الأمر` });

  const addGroup = (title, names) => {
    const lines = names.filter((n) => desc.has(n)).map((n) => {
      used.add(n);
      return `\`/${n}\` — ${desc.get(n)}`.slice(0, 110);
    });
    let chunk = '';
    let first = true;
    const flush = () => {
      if (!chunk) return;
      embed.addFields({ name: first ? title : '\u200b', value: chunk });
      first = false;
      chunk = '';
    };
    for (const line of lines) {
      if (chunk.length + line.length + 1 > 1000) flush();
      chunk += (chunk ? '\n' : '') + line;
    }
    flush();
  };
  groups.forEach(([title, names]) => addGroup(title, names));
  const rest = commands.map((c) => c.name).filter((n) => !used.has(n));
  if (rest.length) addGroup('🧩 أخرى', rest);
  return i.editReply({ embeds: [embed] });
};

handlers.avatar = async (i) => {
  const user = i.options.getUser('member') || i.user;
  const url = user.displayAvatarURL({ extension: 'png', size: 1024 });
  const embed = new EmbedBuilder()
    .setColor(CONFIG.FEEDBACK_COLOR)
    .setAuthor({ name: user.tag || user.username })
    .setTitle('🖼️ Avatar')
    .setDescription(`[تحميل الصورة](${url})`)
    .setImage(url);
  return i.editReply({ embeds: [embed] });
};

handlers.nick = async (i) => {
  const user = i.options.getUser('member', true);
  const nickname = (i.options.getString('nickname') || '').trim().slice(0, 32);
  const m = await getMember(i, user);
  if (!m) return i.editReply('❌ العضو مش موجود في السيرفر.');
  if (!canActOn(i, m)) return i.editReply('❌ مقدرش أغيّر اسم العضو ده (رتبته أعلى منك).');
  if (!m.manageable) return i.editReply('❌ رتبة البوت أقل من العضو ده أو ناقصه صلاحية.');
  await m.setNickname(nickname || null, `by ${i.user.tag}`);
  return i.editReply({
    content: nickname ? `✏️ تم تغيير اسم <@${user.id}> إلى **${nickname}**` : `✏️ تم رجوع اسم <@${user.id}> للأصلي`,
    allowedMentions: { parse: [] },
  });
};

handlers.lockdown = async (i) => {
  const lock = i.options.getString('action', true) === 'lock';
  const d = guildData(i.guild.id);
  let ok = 0;
  let failed = 0;
  for (const ch of i.guild.channels.cache.values()) {
    if (ch.type !== ChannelType.GuildText && ch.type !== ChannelType.GuildAnnouncement) continue;
    // روم التسجيل المقفول بيفضل مقفول
    if (!lock && d.slotSetup && d.slotSetup.closed && ch.id === d.slotSetup.channelId) continue;
    try {
      await ch.permissionOverwrites.edit(i.guild.roles.everyone, { SendMessages: lock ? false : null });
      ok++;
    } catch {
      failed++;
    }
  }
  return i.editReply(`${lock ? '🔒 تم قفل' : '🔓 تم فتح'} ${ok} روم${failed ? `\n⚠️ فشل مع ${failed} روم (صلاحيات)` : ''}`);
};

handlers.poll = async (i) => {
  const question = i.options.getString('question', true).trim().slice(0, 200);
  const options = ['option1', 'option2', 'option3', 'option4', 'option5']
    .map((n) => (i.options.getString(n) || '').trim().slice(0, 80))
    .filter(Boolean);
  if (options.length < 2) return i.editReply('❌ لازم اختيارين على الأقل.');
  const picked = i.options.getChannel('channel');
  const ch = picked ? await i.guild.channels.fetch(picked.id).catch(() => null) : i.channel;
  if (!ch || !ch.isTextBased()) return i.editReply('❌ تعذر الوصول إلى الروم.');

  const emojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'];
  const embed = new EmbedBuilder()
    .setColor(CONFIG.FEEDBACK_COLOR)
    .setAuthor({ name: orgLabel(i.guild) })
    .setTitle(`📊 ${question}`)
    .setDescription(options.map((o, idx) => `${emojis[idx]}  ${o}`).join('\n\n'))
    .setFooter({ text: `By ${(i.member && i.member.displayName) || i.user.username} • ${formatNow()}` });
  const sent = await ch.send({ embeds: [embed] });
  for (let k = 0; k < options.length; k++) await sent.react(emojis[k]).catch(() => null);
  return i.editReply(`✅ تم نشر التصويت في <#${ch.id}>`);
};

handlers.slotlock = async (i) => {
  const d = guildData(i.guild.id);
  const slot = i.options.getInteger('slot', true);
  d.lockedSlots ??= [];
  if (i.options.getBoolean('unlock')) {
    d.lockedSlots = d.lockedSlots.filter((n) => n !== slot);
    save();
    return i.editReply(`🔓 السلوت ${slot} اتفتح.`);
  }
  if (slot > slotMax(d)) return i.editReply(`❌ آخر سلوت هو ${slotMax(d)}.`);
  if (d.slots[slot - 1]) return i.editReply('❌ السلوت ده فيه فريق. امسحه الأول بـ /slotlist remove.');
  if (!d.lockedSlots.includes(slot)) d.lockedSlots.push(slot);
  save();
  return i.editReply(`🔒 السلوت ${slot} اتقفل. المقفول: ${d.lockedSlots.sort((a, b) => a - b).join(', ')}`);
};

handlers.slotcount = async (i) => {
  const d = guildData(i.guild.id);
  const max = slotMax(d);
  const locked = (d.lockedSlots || []).filter((n) => n <= max && !d.slots[n - 1]);
  let filled = 0;
  for (let n = 2; n <= max; n++) if (d.slots[n - 1]) filled++;
  const total = max - 1;
  const free = total - filled - locked.length;
  return i.editReply(`📊 السلوتات (من 2 لـ ${max}):\n✅ مشغول: ${filled}\n🟢 فاضي: ${free}\n🔒 مقفول: ${locked.length}\n⏳ انتظار: ${(d.waitlist || []).length}`);
};

handlers.slotping = async (i) => {
  const d = guildData(i.guild.id);
  const text = (i.options.getString('message', true) || '').replace(/\\n/g, '\n').trim().slice(0, 900);
  const entries = [...d.slots.filter(Boolean), ...(i.options.getBoolean('include_waiting') ? d.waitlist : [])];
  const ids = [...new Set(entries.map((t) => t.captainId).filter(Boolean))];
  if (!ids.length) return i.editReply('❌ مفيش كباتن مسجلين.');
  const picked = i.options.getChannel('channel');
  const ch = picked ? await i.guild.channels.fetch(picked.id).catch(() => null) : i.channel;
  if (!ch || !ch.isTextBased()) return i.editReply('❌ تعذر الوصول إلى الروم.');

  for (let n = 0; n < ids.length; n += 40) {
    const part = ids.slice(n, n + 40);
    const mentions = part.map((id) => `<@${id}>`).join(' ');
    await ch.send({ content: n === 0 ? `${text}\n${mentions}` : mentions, allowedMentions: { users: part } });
  }
  return i.editReply(`📣 تم منشن ${ids.length} كابتن في <#${ch.id}>`);
};

handlers.slotexport = async (i) => {
  const d = guildData(i.guild.id);
  const lines = [];
  for (let n = 1; n <= slotMax(d); n++) {
    const t = d.slots[n - 1];
    lines.push(`${String(n).padStart(2, '0')}. ${t ? t.team : '-'}`);
  }
  if (d.waitlist.length) {
    lines.push('', 'WAITING:');
    d.waitlist.forEach((t, idx) => lines.push(`${idx + 1}. ${t.team}`));
  }
  return i.editReply('```\n' + lines.join('\n').slice(0, 1900) + '\n```');
};

handlers.inrole = async (i) => {
  const role = i.options.getRole('role', true);
  await i.guild.members.fetch().catch(() => null);
  const members = [...i.guild.members.cache.values()].filter((m) => m.roles.cache.has(role.id));
  if (!members.length) return i.editReply({ content: `<@&${role.id}> مفيش حد معاه الرول ده.`, allowedMentions: { parse: [] } });
  const shown = members.slice(0, 40).map((m) => `<@${m.id}>`).join(' ');
  const more = members.length > 40 ? ` ... و ${members.length - 40} كمان` : '';
  return i.editReply({ content: `🎭 <@&${role.id}> — **${members.length}** عضو\n${shown}${more}`.slice(0, 1990), allowedMentions: { parse: [] } });
};

handlers.disconnect = async (i) => {
  const fromOpt = i.options.getChannel('from');
  const ids = parseIds(i.options.getString('members') || '');
  if (!fromOpt && !ids.length) return i.editReply('❌ حدد from (روم صوتي) أو members (منشن الأعضاء).');

  const targets = new Map();
  if (fromOpt) {
    const src = await i.guild.channels.fetch(fromOpt.id).catch(() => null);
    if (src && src.members) for (const m of src.members.values()) targets.set(m.id, m);
  }
  for (const id of ids) {
    const m = await i.guild.members.fetch(id).catch(() => null);
    if (m) targets.set(m.id, m);
  }

  let done = 0;
  const notInVoice = [];
  const failed = [];
  for (const m of targets.values()) {
    if (!m.voice || !m.voice.channel) {
      notInVoice.push(m.id);
      continue;
    }
    try {
      await m.voice.disconnect(`by ${i.user.tag}`);
      done++;
    } catch {
      failed.push(m.id);
    }
  }
  const list = (arr) => arr.map((x) => `<@${x}>`).join(' ');
  let msg = `🔌 تم فصل **${done}** عضو`;
  if (notInVoice.length) msg += `\n⚠️ مش في روم صوتي: ${list(notInVoice)}`;
  if (failed.length) msg += `\n❌ فشل (صلاحية Move Members): ${list(failed)}`;
  if (!targets.size) msg = '❌ مفيش حد يتفصل.';
  return i.editReply({ content: msg, allowedMentions: { parse: [] } });
};

handlers.say = async (i) => {
  const text = (i.options.getString('message') || '').replace(/\\n/g, '\n').slice(0, 2000);
  const img = i.options.getAttachment('image');
  const imgUrl = (i.options.getString('image_url') || '').trim();
  const useEmbed = i.options.getBoolean('embed') ?? false;
  if (!text && !img && !imgUrl) return i.editReply('❌ اكتب رسالة أو حط صورة.');
  if (img && (!img.contentType || !img.contentType.startsWith('image/'))) return i.editReply('❌ الملف لازم يكون صورة.');
  if (imgUrl && !isValidUrl(imgUrl)) return i.editReply('❌ رابط الصورة مش صحيح.');
  const picked = i.options.getChannel('channel');
  const ch = picked ? await i.guild.channels.fetch(picked.id).catch(() => null) : i.channel;
  if (!ch || !ch.isTextBased()) return i.editReply('❌ تعذر الوصول إلى الروم.');
  const replyId = (i.options.getString('reply_to') || '').trim();
  const target = replyId ? await ch.messages.fetch(replyId).catch(() => null) : null;
  const payload = { allowedMentions: { parse: [] } };
  let fileName = null;
  if (img) {
    try {
      const buf = await downloadImage(img.url);
      fileName = `say-${Date.now().toString(36)}.${detectImageExt(buf)}`;
      payload.files = [new AttachmentBuilder(buf, { name: fileName })];
    } catch (e) {
      return i.editReply(`❌ تعذر تحميل الصورة: ${e.message}`);
    }
  }
  if (useEmbed && (fileName || imgUrl)) {
    const emb = new EmbedBuilder().setColor(CONFIG.FEEDBACK_COLOR);
    if (text) emb.setDescription(text);
    emb.setImage(fileName ? `attachment://${fileName}` : imgUrl);
    payload.embeds = [emb];
  } else {
    payload.content = [text, imgUrl].filter(Boolean).join('\n');
  }
  if (target) await target.reply(payload);
  else await ch.send(payload);
  return i.editReply(`✅ تم الإرسال في <#${ch.id}>`);
};

handlers.shortcut = async (i) => {
  const d = guildData(i.guild.id);
  d.shortcuts ??= {};
  const sub = i.options.getSubcommand();
  const NAMES = { open: 'فتح التسجيل', close: 'قفل التسجيل', kick: 'طرد', ban: 'باند', mute: 'ميوت', unmute: 'فك ميوت', lock: 'قفل الروم', unlock: 'فتح الروم', purge: 'مسح رسايل' };
  if (sub === 'add') {
    const word = i.options.getString('word', true).trim().toLowerCase();
    if (!word || /\s/.test(word)) return i.editReply('❌ الكلمة لازم تكون كلمة واحدة من غير مسافات.');
    const action = i.options.getString('action', true);
    d.shortcuts[word] = action;
    save();
    return i.editReply(`✅ لما حد معاه الصلاحية يكتب **${word}** هيتنفذ: ${NAMES[action]}.`);
  }
  if (sub === 'remove') {
    const word = i.options.getString('word', true).trim().toLowerCase();
    if (!d.shortcuts[word]) return i.editReply('❌ الاختصار ده مش موجود.');
    delete d.shortcuts[word];
    save();
    return i.editReply(`🗑️ تم حذف الاختصار **${word}**.`);
  }
  const entries = Object.entries(d.shortcuts);
  if (!entries.length) return i.editReply('مفيش اختصارات. ضيف بـ /shortcut add');
  return i.editReply(entries.map(([w, a]) => `• **${w}** → ${NAMES[a]}`).join('\n'));
};

// ======================= تأكيد حضور السكريم (بالايموجي) =======================
const ABSENCE_LIMIT = 2;
const ABSENCE_BAN_DAYS = 7;

function cairoNowParts() {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(new Date());
  const g = (t) => parseInt(p.find((x) => x.type === t).value, 10) % 24;
  return { h: g('hour'), m: g('minute'), s: g('second') };
}
function msUntilCairo(hh, mm) {
  const n = cairoNowParts();
  let diff = ((hh * 60 + mm) - (n.h * 60 + n.m)) * 60 - n.s;
  if (diff < 0) diff += 86400;
  return diff * 1000;
}
function emojiMatches(r, emoji) {
  return r.emoji.toString() === emoji || r.emoji.name === emoji || r.emoji.id === emoji;
}


// ======================= تأكيد الجاهزية + نداء الكباتن (بزرار) =======================
const rollCalls = new Map(); // messageId -> { guildId, channelId, title, text, entries, ready:Set, endsAt, dm, final }

function rcEmbed(rc, final) {
  const here = rc.entries.filter((e) => rc.ready.has(e.captainId));
  const missing = rc.entries.filter((e) => !rc.ready.has(e.captainId));
  const sec = Math.floor(rc.endsAt / 1000);
  const e = new EmbedBuilder()
    .setColor(final ? (missing.length ? 0xe74c3c : 0x2ecc71) : CONFIG.FEEDBACK_COLOR)
    .setTitle(rc.title)
    .setDescription(`${rc.text}\n\n${final ? '⏱️ انتهى الوقت.' : `⏱️ ينتهي <t:${sec}:R>`}`)
    .addFields(
      { name: `✅ جاهزين (${here.length}/${rc.entries.length})`, value: here.map((x) => x.team).join('، ').slice(0, 1000) || '—' },
      { name: `⏳ لسه (${missing.length})`, value: missing.map((x) => `${x.team} — <@${x.captainId}>`).join('\n').slice(0, 1000) || 'الكل جاهز 🎉' }
    );
  return e;
}

async function startRollCall(i, o) {
  const d = guildData(i.guild.id);
  const entries = d.slots.filter((t) => t && t.captainId).map((t) => ({ team: t.team, captainId: t.captainId }));
  if (!entries.length) return i.editReply('❌ مفيش كباتن مسجلين في السلوتات.');
  const picked = i.options.getChannel('channel');
  const ch = picked ? await i.guild.channels.fetch(picked.id).catch(() => null) : i.channel;
  if (!ch || !ch.isTextBased()) return i.editReply('❌ تعذر الوصول إلى الروم.');
  const rc = {
    guildId: i.guild.id,
    channelId: ch.id,
    title: o.title,
    text: o.text,
    entries,
    ready: new Set(),
    endsAt: Date.now() + o.minutes * 60000,
    dm: i.options.getBoolean('dm') !== false,
  };
  const ids = [...new Set(entries.map((e) => e.captainId))].slice(0, 80);
  const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('rc:go').setLabel(o.button).setStyle(ButtonStyle.Success));
  const sent = await ch.send({
    content: ids.map((id) => `<@${id}>`).join(' '),
    embeds: [rcEmbed(rc, false)],
    components: [row],
    allowedMentions: { users: ids },
  });
  rollCalls.set(sent.id, rc);
  setTimeout(() => finishRollCall(sent.id).catch((e) => console.error('⚠️ خطأ في إنهاء النداء:', e)), o.minutes * 60000);
  return i.editReply(`✅ اتبعت في <#${ch.id}> (${entries.length} تيم) ومدته ${o.minutes} دقيقة.`);
}

async function finishRollCall(msgId) {
  const rc = rollCalls.get(msgId);
  if (!rc) return;
  rollCalls.delete(msgId);
  const guild = client.guilds.cache.get(rc.guildId);
  const ch = guild ? await guild.channels.fetch(rc.channelId).catch(() => null) : null;
  if (!ch) return;
  const msg = await ch.messages.fetch(msgId).catch(() => null);
  if (msg) await msg.edit({ content: '', embeds: [rcEmbed(rc, true)], components: [] }).catch(() => null);
  const missing = rc.entries.filter((e) => !rc.ready.has(e.captainId));
  if (!missing.length) return ch.send(`🎉 ${rc.title}: كل الكباتن جاهزين.`).catch(() => null);
  const ids = [...new Set(missing.map((e) => e.captainId))].slice(0, 80);
  await ch
    .send({ content: `⚠️ ${rc.title}: مردش ${missing.length} تيم\n${missing.map((e) => `• ${e.team} — <@${e.captainId}>`).join('\n').slice(0, 1500)}`, allowedMentions: { users: ids } })
    .catch(() => null);
  if (rc.dm) {
    for (const id of ids) {
      const u = await client.users.fetch(id).catch(() => null);
      if (u) await u.send(`⏰ مردتش على "${rc.title}" في سيرفر ${guild.name}. كلم الإدارة لو لسه عايز تلحق.`).catch(() => null);
    }
  }
}

async function handleRollCallButton(i) {
  const rc = rollCalls.get(i.message.id);
  if (!rc) return i.reply({ content: '⌛ الوقت انتهى أو البوت اتعمله ريستارت.', flags: MessageFlags.Ephemeral });
  if (!rc.entries.some((e) => e.captainId === i.user.id)) return i.reply({ content: '❌ الزر ده لكباتن التيمات المسجلة بس.', flags: MessageFlags.Ephemeral });
  if (rc.ready.has(i.user.id)) return i.reply({ content: '✅ إنت مسجل قبل كده.', flags: MessageFlags.Ephemeral });
  rc.ready.add(i.user.id);
  await i.update({ embeds: [rcEmbed(rc, false)] });
}

handlers.confirm = async (i) =>
  startRollCall(i, {
    title: '✅ تأكيد الجاهزية',
    text: i.options.getString('message') || 'كل كابتن يدوس الزرار تحت لتأكيد إن تيمه جاهز.',
    minutes: i.options.getInteger('minutes', true),
    button: 'جاهز ✅',
  });

handlers.afkcheck = async (i) =>
  startRollCall(i, {
    title: '🙋 نداء الكباتن',
    text: 'كل كابتن يدوس الزرار تحت لو موجود دلوقتي.',
    minutes: i.options.getInteger('minutes') || 2,
    button: 'أنا هنا 🙋',
  });

// ======================= جدول المباريات =======================
function scheduleEmbed(d) {
  const sc = d.schedule;
  const lines = sc.items.map((x, n) => `**${n + 1}.** ${x.day ? `${x.day} • ` : ''}\`${x.time}\` — ${x.label}`);
  return new EmbedBuilder()
    .setColor(CONFIG.FEEDBACK_COLOR)
    .setTitle(`📅 ${sc.title || 'جدول المباريات'}`)
    .setDescription(lines.join('\n').slice(0, 4000) || 'مفيش مواعيد لسه.')
    .setTimestamp();
}

async function refreshSchedule(guild, d) {
  const sc = d.schedule;
  if (!sc.channelId || !sc.messageId) return false;
  const ch = await guild.channels.fetch(sc.channelId).catch(() => null);
  const msg = ch && ch.isTextBased() ? await ch.messages.fetch(sc.messageId).catch(() => null) : null;
  if (!msg) return false;
  await msg.edit({ embeds: [scheduleEmbed(d)] }).catch(() => null);
  return true;
}

handlers.schedule = async (i) => {
  const d = guildData(i.guild.id);
  d.schedule ??= { title: '', items: [], channelId: null, messageId: null };
  const sc = d.schedule;
  const sub = i.options.getSubcommand();

  if (sub === 'add') {
    if (sc.items.length >= 40) return i.editReply('❌ الجدول وصل 40 موعد. امسح أو احذف شوية.');
    sc.items.push({ time: i.options.getString('time', true), label: i.options.getString('label', true), day: i.options.getString('day') || '' });
  } else if (sub === 'remove') {
    const n = i.options.getInteger('number', true);
    if (n > sc.items.length) return i.editReply(`❌ مفيش موعد رقم ${n}. عندك ${sc.items.length}.`);
    sc.items.splice(n - 1, 1);
  } else if (sub === 'title') {
    sc.title = i.options.getString('text', true);
  } else if (sub === 'clear') {
    sc.items = [];
  } else if (sub === 'post') {
    const picked = i.options.getChannel('channel');
    const ch = picked ? await i.guild.channels.fetch(picked.id).catch(() => null) : i.channel;
    if (!ch || !ch.isTextBased()) return i.editReply('❌ تعذر الوصول إلى الروم.');
    if (sc.channelId === ch.id && (await refreshSchedule(i.guild, d))) {
      save();
      return i.editReply('✅ الجدول اتحدث في مكانه.');
    }
    const sent = await ch.send({ embeds: [scheduleEmbed(d)] });
    sc.channelId = ch.id;
    sc.messageId = sent.id;
    save();
    return i.editReply(`✅ الجدول اتنشر في <#${ch.id}> وهيتحدث لوحده مع أي تعديل.`);
  }
  save();
  const live = await refreshSchedule(i.guild, d);
  return i.editReply({ content: `✅ تم.${live ? ' (الجدول المنشور اتحدث)' : sc.messageId ? '' : ' استخدم `/schedule post` لنشره.'}`, embeds: [scheduleEmbed(d)] });
};

handlers.servers = async (i) => {
  const app = await client.application.fetch().catch(() => null);
  const owner = app && app.owner ? (app.owner.ownerId || app.owner.id) : null;
  const ids = app && app.owner && app.owner.members ? [...app.owner.members.keys()] : [];
  if (i.user.id !== owner && !ids.includes(i.user.id)) return i.editReply('❌ الأمر ده لمالك البوت بس.');
  const want = (i.options.getString('server') || '').trim();
  if (want) {
    const g = client.guilds.cache.get(want) || [...client.guilds.cache.values()].find((x) => x.name.toLowerCase().includes(want.toLowerCase()));
    if (!g) return i.editReply('❌ مفيش سيرفر بالاسم أو الـ ID ده. جرب /servers من غير اختيارات تشوف الأسماء.');
    const all = await g.members.fetch().catch(() => null);
    if (!all) return i.editReply('❌ مقدرتش أجيب الأعضاء (جرب تاني بعد شوية).');
    const rows = [...all.values()]
      .sort((a, b) => Number(a.user.bot) - Number(b.user.bot) || a.displayName.localeCompare(b.displayName))
      .map((m) => `${m.user.bot ? '[BOT] ' : ''}${m.displayName} (@${m.user.username}) - ${m.id}`);
    const text = `${g.name} - ${rows.length} عضو\n\n${rows.join('\n')}`;
    return i.editReply({ content: `👥 أعضاء **${g.name}**: ${rows.length}`, files: [new AttachmentBuilder(Buffer.from(text, 'utf8'), { name: 'members.txt' })] });
  }
  const lines = [];
  let n = 0;
  for (const g of client.guilds.cache.values()) {
    n++;
    let link = null;
    try {
      const me = g.members.me || (await g.members.fetchMe());
      const chans = [...(await g.channels.fetch()).values()].filter(
        (c) => c && c.isTextBased() && !c.isThread() && typeof c.createInvite === 'function' && c.permissionsFor(me)?.has('CreateInstantInvite')
      );
      const pick = chans.find((c) => g.systemChannelId === c.id) || chans[0];
      if (pick) link = (await pick.createInvite({ maxAge: 0, maxUses: 0, unique: false, reason: 'طلب مالك البوت' })).url;
    } catch (e) {
      link = null;
    }
    lines.push(`${n}. **${g.name}** — ${g.memberCount} عضو\n${link || '⚠️ البوت ملوش صلاحية Create Invite هناك'}`);
  }
  return i.editReply(`البوت موجود في ${client.guilds.cache.size} سيرفر:\n\n${lines.join('\n\n')}`.slice(0, 1900));
};

handlers.autorole = async (i) => {
  const d = guildData(i.guild.id);
  d.autorole ??= { members: null, bots: null };
  const sub = i.options.getSubcommand();
  const label = { members: 'الأعضاء', bots: 'البوتات' };

  if (sub === 'list') {
    return i.editReply(
      `🎭 الأوتو رول:\n• الأعضاء: ${d.autorole.members ? `<@&${d.autorole.members}>` : 'مش متحدد'}\n• البوتات: ${d.autorole.bots ? `<@&${d.autorole.bots}>` : 'مش متحدد'}`
    );
  }
  if (sub === 'off') {
    const type = i.options.getString('type', true);
    d.autorole[type] = null;
    save();
    return i.editReply(`✅ اتوقف الأوتو رول لـ${label[type]}.`);
  }
  if (sub === 'set') {
    const type = i.options.getString('type', true);
    const role = i.options.getRole('role', true);
    const me = i.guild.members.me || (await i.guild.members.fetchMe());
    if (role.managed || role.id === i.guild.id) return i.editReply('❌ الرول ده مينفعش يتدي (رول بوت أو @everyone).');
    if (role.position >= me.roles.highest.position) return i.editReply('❌ الرول ده أعلى من رول البوت. ارفع رول البوت فوقه من إعدادات السيرفر الأول.');
    d.autorole[type] = role.id;
    save();
    return i.editReply(`✅ كل ${type === 'bots' ? 'بوت' : 'عضو'} جديد هياخد <@&${role.id}> أوتوماتيك.`);
  }
  // apply
  const all = await i.guild.members.fetch().catch(() => null);
  if (!all) return i.editReply('❌ مقدرتش أجيب الأعضاء.');
  let ok = 0;
  let fail = 0;
  for (const m of all.values()) {
    const rid = m.user.bot ? d.autorole.bots : d.autorole.members;
    if (!rid || m.roles.cache.has(rid)) continue;
    await m.roles.add(rid, 'autorole apply').then(() => ok++).catch(() => fail++);
  }
  return i.editReply(`✅ اتدى الرول لـ ${ok}${fail ? ` (فشل ${fail})` : ''}.`);
};

handlers.antiraid = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();
  const fmt = (a) =>
    a
      ? `🛡️ مفعّل\n• أقل عمر حساب: ${a.minAgeDays ? `${a.minAgeDays} يوم` : 'بلا فحص'}\n• دخول جماعي: ${a.joinLimit ? `أكتر من ${a.joinLimit} في ${a.joinWindow} ثانية` : 'بلا فحص'}\n• الإجراء: ${a.action === 'ban' ? 'بان' : 'كيك'}\n• التنبيهات: ${a.alertChannelId ? `<#${a.alertChannelId}>` : 'مفيش'}`
      : '🛡️ الحماية مقفولة.';
  if (sub === 'status') return i.editReply(fmt(d.antiraid));
  if (sub === 'off') {
    d.antiraid = null;
    save();
    return i.editReply('✅ اتقفلت الحماية.');
  }
  const old = d.antiraid || {};
  const ch = i.options.getChannel('channel');
  d.antiraid = {
    minAgeDays: i.options.getInteger('min_age_days') ?? old.minAgeDays ?? 0,
    joinLimit: i.options.getInteger('join_limit') ?? old.joinLimit ?? 0,
    joinWindow: i.options.getInteger('join_window') ?? old.joinWindow ?? 30,
    action: i.options.getString('action') || old.action || 'kick',
    alertChannelId: ch ? ch.id : old.alertChannelId || null,
  };
  save();
  return i.editReply('✅ اتحفظت.\n' + fmt(d.antiraid));
};

const recentJoins = new Map(); // guildId -> [{id, at}]
async function antiRaidCheck(member) {
  const d = guildData(member.guild.id);
  const a = d.antiraid;
  if (!a || member.user.bot) return false;
  let reason = null;
  const victims = [member];
  if (a.minAgeDays && Date.now() - member.user.createdTimestamp < a.minAgeDays * UNIT_MS.days) {
    reason = `حساب جديد (أقل من ${a.minAgeDays} يوم)`;
  }
  if (!reason && a.joinLimit) {
    const arr = (recentJoins.get(member.guild.id) || []).filter((x) => Date.now() - x.at < a.joinWindow * 1000);
    arr.push({ id: member.id, at: Date.now() });
    recentJoins.set(member.guild.id, arr);
    if (arr.length > a.joinLimit) {
      reason = `دخول جماعي (${arr.length} في ${a.joinWindow} ثانية)`;
      for (const x of arr) {
        if (x.id === member.id) continue;
        const m = await member.guild.members.fetch(x.id).catch(() => null);
        if (m && !victims.includes(m)) victims.push(m);
      }
    }
  }
  if (!reason) return false;
  const done = [];
  for (const m of victims) {
    const ok = await (a.action === 'ban' ? m.ban({ reason: `antiraid: ${reason}` }) : m.kick(`antiraid: ${reason}`)).then(() => true).catch(() => false);
    if (ok) done.push(`${m.user.tag}`);
  }
  if (a.alertChannelId) {
    const ch = await member.guild.channels.fetch(a.alertChannelId).catch(() => null);
    if (ch && ch.isTextBased()) {
      await ch
        .send({
          content: `🛡️ **Anti-Raid** — ${reason}\n${a.action === 'ban' ? 'اتبند' : 'اتكيك'}: ${done.join('، ') || 'محدش (مفيش صلاحية)'}`.slice(0, 1900),
          allowedMentions: { parse: [] },
        })
        .catch(() => null);
    }
  }
  return done.includes(member.user.tag);
}

handlers.botrole = async (i) => {
  const want = (i.options.getString('server') || '').trim();
  let g = i.guild;
  if (want) {
    const app = await client.application.fetch().catch(() => null);
    const owner = app && app.owner ? app.owner.ownerId || app.owner.id : null;
    const ids = app && app.owner && app.owner.members ? [...app.owner.members.keys()] : [];
    if (i.user.id !== owner && !ids.includes(i.user.id)) return i.editReply('❌ السيرفرات التانية لمالك البوت بس.');
    g = client.guilds.cache.get(want) || [...client.guilds.cache.values()].find((x) => x.name.toLowerCase().includes(want.toLowerCase()));
    if (!g) return i.editReply('❌ مفيش سيرفر بالاسم أو الـ ID ده.');
  }
  const me = g.members.me || (await g.members.fetchMe());
  await g.roles.fetch().catch(() => null);
  const top = me.roles.highest;
  const above = [...g.roles.cache.values()].filter((r) => r.id !== g.id && r.position > top.position).sort((a, b) => b.position - a.position);
  const need = [
    ['ManageRoles', 'إدارة الرولات'],
    ['KickMembers', 'كيك'],
    ['BanMembers', 'بان'],
    ['ManageChannels', 'إدارة الرومات'],
    ['ManageMessages', 'إدارة الرسايل'],
    ['CreateInstantInvite', 'إنشاء دعوات'],
    ['AddReactions', 'إضافة ايموجي'],
    ['ReadMessageHistory', 'قراءة التاريخ'],
  ];
  const missing = need.filter(([p]) => !me.permissions.has(p)).map(([, n]) => n);
  const lines = [
    `🤖 **${g.name}**`,
    `• أعلى رول للبوت: **${top.name}** (ترتيب ${top.position} من ${g.roles.cache.size - 1})`,
    `• رولات فوق البوت: ${above.length}${above.length ? `\n${above.slice(0, 15).map((r) => `   - ${r.name}`).join('\n')}${above.length > 15 ? '\n   ...' : ''}` : ''}`,
    `• صلاحيات ناقصة: ${missing.length ? missing.join('، ') : 'مفيش'}`,
    above.length ? '\n⬆️ عشان البوت يدي أو يشيل الرولات دي: صاحب السيرفر يسحب رول البوت فوقها (إعدادات السيرفر ← الرولات).' : '\n✅ رول البوت فوق كل الرولات.',
  ];
  return i.editReply(lines.join('\n').slice(0, 1900));
};

// ======================= إحصائيات التيمات =======================
handlers.scrimstats = async (i) => {
  const d = guildData(i.guild.id);
  const key = normTeam(i.options.getString('team', true));
  const sc = d.scrimScoring;
  let name = null;
  let matches = 0, wins = 0, kills = 0, points = 0, rankSum = 0, best = 99, skipped = 0;
  for (const m of Object.values(d.scrimResults.matches)) {
    for (const r of m.rows) {
      if (normTeam(r.team) !== key) continue;
      name = r.team;
      matches++;
      rankSum += r.rank;
      best = Math.min(best, r.rank);
      if (r.rank === 1) wins++;
      if (rowCounts(r)) {
        kills += r.kills;
        points += (sc.placement[r.rank - 1] || 0) + r.kills * sc.kill;
      } else skipped++;
    }
  }
  const abs = (d.absences && d.absences[key] && d.absences[key].count) || 0;
  const bl = d.blacklist.find((b) => b.key === key && b.until > Date.now());
  if (!matches) return i.editReply(`❌ مفيش نتايج متسجلة للتيم ده${abs ? ` (غيابات: ${abs}/2)` : ''}.`);
  const e = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`📊 ${name}`)
    .addFields(
      { name: 'ماتشات', value: String(matches), inline: true },
      { name: 'فوز', value: String(wins), inline: true },
      { name: 'أفضل مركز', value: String(best), inline: true },
      { name: 'متوسط المركز', value: (rankSum / matches).toFixed(1), inline: true },
      { name: 'كيلز (محسوبة)', value: String(kills), inline: true },
      { name: 'النقط', value: String(points), inline: true },
      { name: 'غيابات', value: `${abs}/2`, inline: true },
      { name: 'بلاك ليست', value: bl ? `لحد <t:${Math.floor(bl.until / 1000)}:d>` : 'لا', inline: true }
    );
  if (skipped) e.setFooter({ text: `${skipped} ماتش مش محسوب (تيم مش موحد)` });
  return i.editReply({ embeds: [e] });
};

// ======================= جيف أواي =======================
function gwEmbed(g, ended, winnersText) {
  const e = new EmbedBuilder()
    .setColor(ended ? 0x95a5a6 : 0xf1c40f)
    .setTitle(`🎁 ${g.prize}`)
    .setDescription(
      ended
        ? `انتهى.\n🏆 الفايزين: ${winnersText}`
        : `اضغط الزر عشان تدخل (اضغط تاني تخرج).\n⏰ ينتهي <t:${Math.floor(g.endAt / 1000)}:R>\n🏆 عدد الفايزين: ${g.winners}`
    )
    .setFooter({ text: `${g.entries.length} مشترك` });
  return e;
}
async function endGiveaway(guildId, msgId) {
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return;
  const d = guildData(guildId);
  const g = d.giveaways[msgId];
  if (!g || g.done) return;
  g.done = true;
  const pool = [...g.entries];
  const win = [];
  while (pool.length && win.length < g.winners) win.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  save();
  const ch = await guild.channels.fetch(g.channelId).catch(() => null);
  if (!ch || !ch.isTextBased()) return;
  const text = win.length ? win.map((id) => `<@${id}>`).join(' ') : 'مفيش مشتركين';
  const msg = await ch.messages.fetch(msgId).catch(() => null);
  if (msg) await msg.edit({ embeds: [gwEmbed(g, true, text)], components: [] }).catch(() => null);
  await ch.send({ content: win.length ? `🎉 مبروك ${text}! كسبتوا **${g.prize}**` : `😕 الجيف أواي على **${g.prize}** خلص من غير مشتركين.`, allowedMentions: { users: win } }).catch(() => null);
}
function scheduleGiveaway(guildId, msgId) {
  const g = guildData(guildId).giveaways[msgId];
  if (!g || g.done) return;
  setTimeout(() => endGiveaway(guildId, msgId).catch((e) => console.error('⚠️ giveaway:', e.message)), Math.max(1000, g.endAt - Date.now()));
}
async function handleGiveawayButton(i) {
  const d = guildData(i.guild.id);
  const g = d.giveaways[i.message.id];
  if (!g || g.done) return i.reply({ content: '❌ الجيف أواي ده خلص.', flags: MessageFlags.Ephemeral });
  const at = g.entries.indexOf(i.user.id);
  if (at >= 0) g.entries.splice(at, 1);
  else g.entries.push(i.user.id);
  save();
  return i.update({ embeds: [gwEmbed(g, false)] });
}
handlers.giveaway = async (i) => {
  const d = guildData(i.guild.id);
  if (i.options.getSubcommand() === 'end') {
    const id = i.options.getString('message_id', true).trim();
    if (!d.giveaways[id] || d.giveaways[id].done) return i.editReply('❌ مفيش جيف أواي شغال بالـ ID ده.');
    await endGiveaway(i.guild.id, id);
    return i.editReply('✅ اتنهى.');
  }
  const picked = i.options.getChannel('channel');
  const ch = picked ? await i.guild.channels.fetch(picked.id).catch(() => null) : i.channel;
  if (!ch || !ch.isTextBased()) return i.editReply('❌ تعذر الوصول إلى الروم.');
  const g = {
    channelId: ch.id,
    prize: i.options.getString('prize', true).slice(0, 200),
    winners: i.options.getInteger('winners') ?? 1,
    endAt: Date.now() + i.options.getInteger('minutes', true) * 60000,
    entries: [],
    done: false,
  };
  const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('gw:join').setLabel('دخول').setEmoji('🎉').setStyle(ButtonStyle.Success));
  const msg = await ch.send({ embeds: [gwEmbed(g, false)], components: [row] });
  d.giveaways[msg.id] = g;
  save();
  scheduleGiveaway(i.guild.id, msg.id);
  return i.editReply(`✅ بدأ الجيف أواي (ID للإنهاء المبكر: ${msg.id})`);
};

// ======================= إحصائيات السيرفر =======================
function statBump(guildId, key) {
  const d = guildData(guildId);
  const day = new Date(Date.now() + 2 * 3600000).toISOString().slice(0, 10);
  const e = (d.stats.days[day] ??= { j: 0, l: 0 });
  e[key]++;
  const keys = Object.keys(d.stats.days).sort();
  while (keys.length > 60) delete d.stats.days[keys.shift()];
  save();
}
client.on(Events.GuildMemberAdd, (m) => { try { statBump(m.guild.id, 'j'); } catch (e) {} });
client.on(Events.GuildMemberRemove, (m) => { try { statBump(m.guild.id, 'l'); } catch (e) {} });

handlers.stats = async (i) => {
  const g = i.guild;
  const d = guildData(g.id);
  await g.members.fetch().catch(() => null);
  const bots = g.members.cache.filter((m) => m.user.bot).size;
  const days = Object.keys(d.stats.days).sort().slice(-7);
  const j = days.reduce((a, k) => a + d.stats.days[k].j, 0);
  const l = days.reduce((a, k) => a + d.stats.days[k].l, 0);
  const e = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`📈 ${g.name}`)
    .addFields(
      { name: 'الأعضاء', value: `${g.memberCount} (بشر ${g.memberCount - bots} / بوتات ${bots})`, inline: true },
      { name: 'الرومات', value: String(g.channels.cache.size), inline: true },
      { name: 'الرولات', value: String(g.roles.cache.size - 1), inline: true },
      { name: 'البوست', value: `${g.premiumSubscriptionCount || 0} (لفل ${g.premiumTier})`, inline: true },
      { name: 'اتعمل', value: `<t:${Math.floor(g.createdTimestamp / 1000)}:D>`, inline: true },
      { name: 'آخر 7 أيام (من لما البوت بدأ يعد)', value: `دخول ${j} / خروج ${l}`, inline: false }
    );
  return i.editReply({ embeds: [e] });
};

const roomAlertTimers = new Map();
async function dmCaptains(guild, text) {
  const d = guildData(guild.id);
  const caps = new Map();
  d.slots.forEach((t, idx) => { if (t && t.captainId) caps.set(t.captainId, `${t.team} (سلوت ${idx + 1})`); });
  let ok = 0;
  const failed = [];
  for (const [uid, label] of caps) {
    try {
      const u = await client.users.fetch(uid);
      await u.send(text.replace('{team}', label));
      ok++;
    } catch { failed.push(label); }
  }
  return { total: caps.size, ok, failed };
}

handlers.roomalert = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();
  if (!d.slots.some((t) => t && t.captainId)) return i.editReply('❌ مفيش كباتن مسجلين في السلوتات.');

  if (sub === 'cancel') {
    const old = roomAlertTimers.get(i.guild.id);
    if (!old) return i.editReply('مفيش تنبيه مجدول.');
    clearTimeout(old.timer);
    roomAlertTimers.delete(i.guild.id);
    return i.editReply('✅ اتلغى التنبيه.');
  }

  if (sub === 'id') {
    const rid = i.options.getString('roomid');
    const pw = i.options.getString('password');
    const ch = i.options.getChannel('channel');
    const text =
      '🚨 **الأيدي نزل!**' +
      (rid ? `\nالأيدي: \`${rid}\`` : '') +
      (pw ? `\nالباسورد: \`${pw}\`` : '') +
      (ch ? `\nشوفه في <#${ch.id}>` : '') +
      '\nفريقك: {team}\nادخل دلوقتي.';
    const r = await dmCaptains(i.guild, text);
    return i.editReply(`✅ اتبعت لـ ${r.ok} من ${r.total} كابتن.${r.failed.length ? `\n⚠️ الخاص مقفول عند: ${r.failed.join('، ')}` : ''}`);
  }

  const t = i.options.getString('time', true).trim();
  const m = t.match(/^(\d{1,2}):(\d{2})$/);
  if (!m || +m[1] > 23 || +m[2] > 59) return i.editReply('❌ الوقت غلط. اكتبه كده: 21:30');
  const before = i.options.getInteger('before') || 5;
  const note = i.options.getString('note');
  const startMs = msUntilCairo(+m[1], +m[2]);
  const delay = Math.max(0, startMs - before * 60000);
  const old = roomAlertTimers.get(i.guild.id);
  if (old) clearTimeout(old.timer);
  const guild = i.guild;
  const timer = setTimeout(async () => {
    roomAlertTimers.delete(guild.id);
    await dmCaptains(guild, `⏰ **الماتش هيبدأ بعد ${before} دقايق** (الساعة ${t})\nفريقك: {team}\nجهزوا نفسكم${note ? `\n${note}` : ''}`).catch((e) => console.error('⚠️ roomalert:', e));
  }, delay);
  roomAlertTimers.set(guild.id, { timer });
  return i.editReply(`✅ هبعت للكباتن في الخاص الساعة ${t} بتوقيت القاهرة ناقص ${before} دقايق (بعد حوالي ${Math.round(delay / 60000)} دقيقة).\nلو البوت اتعمله ريستارت التنبيه بيتمسح.\nلما الأيدي ينزل استخدم \`/roomalert id\`.`);
};

handlers.embed = async (i) => {
  const title = i.options.getString('title');
  const desc = (i.options.getString('description') || '').replace(/\\n/g, '\n');
  const image = i.options.getAttachment('image');
  const thumb = i.options.getAttachment('thumbnail');
  if (!title && !desc && !image) return i.editReply('❌ اكتب عنوان أو وصف أو صورة على الأقل.');
  const colorRaw = (i.options.getString('color') || '').replace('#', '').trim();
  let color = 0x000000;
  if (colorRaw) {
    if (!/^[0-9a-fA-F]{6}$/.test(colorRaw)) return i.editReply('❌ اللون لازم هيكس من 6 حروف مثال ff0000');
    color = parseInt(colorRaw, 16);
  }
  const label = i.options.getString('button_label');
  const url = i.options.getString('button_url');
  if ((label && !url) || (url && !label)) return i.editReply('❌ الزرار محتاج اسم ولينك مع بعض.');
  if (url && !/^https?:\/\//i.test(url)) return i.editReply('❌ اللينك لازم يبدأ بـ https://');
  for (const a of [image, thumb]) {
    if (a && !(a.contentType || '').startsWith('image/')) return i.editReply('❌ الملفات لازم تكون صور.');
  }
  const e = new EmbedBuilder().setColor(color);
  if (title) e.setTitle(title);
  if (desc) e.setDescription(desc);
  if (image) e.setImage(image.url);
  if (thumb) e.setThumbnail(thumb.url);
  const footer = i.options.getString('footer');
  if (footer) e.setFooter({ text: footer });
  const picked = i.options.getChannel('channel');
  const ch = picked ? await i.guild.channels.fetch(picked.id).catch(() => null) : i.channel;
  if (!ch || !ch.isTextBased()) return i.editReply('❌ تعذر الوصول إلى الروم.');
  const role = i.options.getRole('mention_role');
  const payload = { embeds: [e] };
  if (role) { payload.content = `<@&${role.id}>`; payload.allowedMentions = { roles: [role.id] }; }
  if (label && url) payload.components = [new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel(label.slice(0, 80)).setURL(url).setStyle(ButtonStyle.Link))];
  try {
    await ch.send(payload);
  } catch (err) {
    return i.editReply(`❌ مقدرتش ابعت في الروم: ${String(err.message || err).slice(0, 200)}`);
  }
  return i.editReply(`✅ اتبعت في <#${ch.id}>`);
};

handlers.backup = async (i) => {
  if (i.fromDashboard) return i.editReply('❌ النسخة الاحتياطية بتتبعت من ديسكورد بس.');
  save();
  const buf = fs.readFileSync(DB_FILE);
  const stamp = new Date().toISOString().slice(0, 10);
  return i.editReply({
    content: '💾 نسخة احتياطية من كل إعدادات البوت. احتفظ بيها لنفسك (فيها بيانات حساسة زي ويب هوك الفيدباك).',
    files: [new AttachmentBuilder(buf, { name: `bot-backup-${stamp}.json` })],
  });
};

handlers.restore = async (i) => {
  const att = i.options.getAttachment('file', true);
  if ((att.size || 0) > 8 * 1024 * 1024) return i.editReply('❌ الملف كبير.');
  const res = await fetch(att.url);
  if (!res.ok) return i.editReply('❌ تعذر تحميل الملف.');
  let parsed;
  try {
    parsed = JSON.parse(await res.text());
  } catch {
    return i.editReply('❌ الملف مش JSON صالح.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return i.editReply('❌ شكل الملف غير صحيح.');

  fs.copyFileSync(DB_FILE, path.join(DATA_DIR, `db.before-restore-${Date.now()}.json`)); // نسخة من الحالي للأمان
  for (const k of Object.keys(db)) delete db[k];
  Object.assign(db, parsed);
  save();
  return i.editReply(`✅ تم استرجاع الإعدادات (${Object.keys(parsed).length} سيرفر). اتحفظت نسخة من القديم جنب الملف.`);
};

// ======================= حساب نتايج السكريم من الاسكرينات =======================
const MIME_BY_EXT = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isRetryableAIError = (err) => {
  const msg = String((err && err.message) || err || '');
  return (
    (err && err.name === 'AbortError') ||
    /aborted|high demand|overloaded|unavailable|try again later|timeout|503|502|504|ECONNRESET|ETIMEDOUT|fetch failed/i.test(msg)
  );
};

async function callAI(system, question, opts = {}) {
  const provider = aiProvider();
  if (!provider) throw new Error('مفيش مفتاح API. ضيف GEMINI_API_KEY (مجاني) أو ANTHROPIC_API_KEY في ملف .env');
  const maxAttempts = opts.retries ?? 3;
  const timeoutMs = opts.timeoutMs || 90000;
  let lastErr;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      return provider === 'gemini'
        ? await askGemini(system, question, ctrl.signal, opts)
        : await askClaude(system, question, ctrl.signal, opts);
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts && isRetryableAIError(err)) {
        await sleep(1500 * attempt);
        continue;
      }
      if (err && (err.name === 'AbortError' || /aborted/i.test(String(err.message || '')))) {
        throw new Error('الموديل أخد وقت طويل أو السيرفر مضغوط حاليًا، جرّب تاني بعد ثواني.');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

// بيوحّد اسم الفريق مع اللي مسجل في السلوتات أو في ماتشات قبل كده (يصلّح أخطاء القراءة الصغيرة)
function canonicalTeam(d, raw, used = new Set()) {
  const name = String(raw || '').trim().slice(0, 40) || '?';
  const key = normTeam(name);
  const pool = new Set(d.slots.filter(Boolean).map((t) => t.team));
  for (const m of Object.values(d.scrimResults.matches)) for (const r of m.rows) pool.add(r.team);

  let best = null;
  let bestDist = Infinity;
  for (const cand of pool) {
    if (used.has(cand)) continue;
    const ck = normTeam(cand);
    if (ck === key) return cand;
    if (!key || !ck) continue;
    if (key.replace(/\D/g, '') !== ck.replace(/\D/g, '')) continue; // الأرقام لازم تتطابق (Team1 غير Team2)
    const dist = levenshtein(key, ck);
    if (dist < bestDist) {
      best = cand;
      bestDist = dist;
    }
  }
  const limit = key.length >= 6 ? 2 : key.length >= 4 ? 1 : 0;
  return best !== null && bestDist <= limit ? best : name;
}

// توحيد التيم: لازم على الأقل لاعبين يبدأ اسمهم بنفس التاج (حتى لو من غير فاصل: TTPxISKO / K25xA7a / MADpl77k)
function cleanPlayer(name) {
  // يوحّد الخطوط المزخرفة (𝗡𝗚𝗫 / ＮＧＸ → NGX) ويشيل التشكيل والحروف الخفية والرموز اللي في الأول
  return String(name || '')
    .normalize('NFKC')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u0640\u064b-\u065f]/g, '')
    .trim()
    .replace(/^[^\p{L}\p{N}]+/u, '');
}
function sharedTag(a, b) {
  const x = cleanPlayer(a);
  const y = cleanPlayer(b);
  let n = 0;
  while (n < x.length && n < y.length && x[n].toLowerCase() === y[n].toLowerCase()) n++;
  if (n < 2) return false;
  return true; // حرفين مشتركين في الأول كفاية (أسهل: الأفضل نحسب النقط عن إننا نشيلها غلط)
  // eslint-disable-next-line no-unreachable
  const boundary = (t) => {
    const c = t[n];
    if (c === undefined) return true;
    if (!/[\p{L}\p{N}]/u.test(c)) return true;
    if (c === 'x' || c === 'X' || c === '×') return true;
    const prev = t[n - 1];
    return c === c.toUpperCase() && c !== c.toLowerCase() && prev === prev.toLowerCase() && prev !== prev.toUpperCase();
  };
  return boundary(x) && boundary(y);
}
function checkUnified(players) {
  if (!Array.isArray(players) || players.length < 2) return true; // مش واضح → منحاسبش عليه
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      if (sharedTag(players[i], players[j])) return true;
    }
  }
  return false;
}
function rowCounts(r) {
  if (r.override === true) return true;
  if (r.override === false) return false;
  return !r.noTag;
}

function tryParseJson(text) {
  const raw = String(text || '');
  const m = raw.match(/\{[\s\S]*\}/);
  const body = m ? m[0] : raw;
  const attempts = [
    body,
    // باكسلاش أو رموز غريبة جوه أسماء اللاعبين
    body.replace(/\\(?!["\\/bfnrtu])/g, '/').replace(/[\u0000-\u001f]/g, ' '),
  ];
  for (const t of attempts) {
    try {
      return JSON.parse(t);
    } catch {
      /* جرّب اللي بعده */
    }
  }
  // آخر حل: نطلع الصفوف واحد واحد ونتجاهل أسماء اللاعبين الخربانة
  const rows = [];
  const re = /\{[^{}]*?"rank"\s*:\s*(\d+)[^{}]*?\}/g;
  let mm;
  while ((mm = re.exec(body))) {
    const chunk = mm[0];
    const team = (chunk.match(/"team"\s*:\s*"((?:[^"\\]|\\.)*)"/) || [])[1];
    const kills = (chunk.match(/"kills"\s*:\s*(\d+)/) || [])[1];
    const arr = chunk.match(/"players"\s*:\s*\[([\s\S]*)\]/);
    let players = [];
    if (arr) {
      players = [...arr[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((x) => x[1].replace(/\\/g, '/'));
    }
    if (team) rows.push({ rank: Number(mm[1]), team: team.replace(/\\/g, '/'), kills: Number(kills || 0), players });
  }
  return rows.length ? { rows } : null;
}

function deriveTag(players) {
  const list = (Array.isArray(players) ? players : []).map((p) => String(p || '').trim()).filter(Boolean);
  if (list.length < 2) return '';
  const cnt = new Map();
  const bump = (k) => cnt.set(k, (cnt.get(k) || 0) + 1);
  for (const p of list) {
    const m = p.match(/^(.{1,12}?)\s*[丨｜|:：\-_.·•\/\\]/u);
    if (m && m[1].trim()) bump(m[1].trim());
  }
  let best = '', bc = 1;
  for (const [k, v] of cnt) if (v > bc) { best = k; bc = v; }
  if (best) return best;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      let n = 0;
      while (n < list[i].length && n < list[j].length && list[i][n].toLowerCase() === list[j][n].toLowerCase()) n++;
      if (n >= 2 && n > best.length) best = list[i].slice(0, n).trim();
    }
  }
  return best;
}
const isGenericTeam = (t) => !t || /^(team|فريق|تيم)\s*#?\d*$/iu.test(String(t).trim());

function parseStandings(text) {
  let data = tryParseJson(text);
  if (!data) throw new Error('الرد مش بصيغة صحيحة، جرّب تاني.');
  const rows = Array.isArray(data) ? data : data.rows;
  if (!Array.isArray(rows)) throw new Error('مفيش نتايج في الرد.');
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    const rank = Math.round(Number(r.rank));
    const kills = Math.max(0, Math.round(Number(r.kills) || 0));
    let team = String(r.team || '').trim().slice(0, 40);
    const players0 = (Array.isArray(r.players) ? r.players : []).map((x) => String(x || '').trim()).filter(Boolean);
    if (isGenericTeam(team)) { const tg = deriveTag(players0); if (tg) team = tg.slice(0, 40); }
    if (!Number.isFinite(rank) || rank < 1 || rank > 99 || !team || seen.has(rank)) continue;
    seen.add(rank);
    const players = (Array.isArray(r.players) ? r.players : []).map((x) => String(x || '').trim().slice(0, 40)).filter(Boolean).slice(0, 6);
    const row = { rank, team, kills, players };
    if (!checkUnified(players)) row.noTag = true;
    out.push(row);
  }
  out.sort((a, b) => a.rank - b.rank);
  if (!out.length) throw new Error('ما قدرتش أقرأ أي فرق من الصور. جرّب صور أوضح.');
  return out;
}

async function loadImages(atts) {
  const images = [];
  for (const a of atts) {
    if (!a.contentType || !a.contentType.startsWith('image/')) throw new Error('كل الملفات لازم تكون صور.');
    if ((a.size || 0) > 8 * 1024 * 1024) throw new Error('إحدى الصور كبيرة (الحد 8MB).');
    const res = await fetch(a.url);
    if (!res.ok) throw new Error('تعذر تحميل إحدى الصور.');
    const buf = Buffer.from(await res.arrayBuffer());
    const ext = detectImageExt(buf);
    if (!ext) throw new Error('إحدى الصور مش صالحة.');
    images.push({ mime: MIME_BY_EXT[ext], data: buf.toString('base64') });
  }
  return images;
}

async function extractStandings(d, images) {
  const known = d.slots.filter(Boolean).map((t) => t.team).slice(0, 50);
  const system = [
    'You read PUBG Mobile custom-room / scrim RESULT screenshots and extract the TEAM standings.',
    'Return ONLY JSON in this exact shape: {"rows":[{"rank":1,"team":"NAME","kills":12,"players":["TAG丨p1","TAG丨p2"]}]}',
    'Rules:',
    '- rank = the team final placement (1 = winner). Read it from the rank/placement number shown for that team.',
    '- kills = the TOTAL eliminations of the whole team. If only players are listed with their kills, add up the players of the same team.',
    '- team = the team name. PUBG result screens usually do NOT show a team name, only player names that start with the clan tag (e.g. "NGX丨Ali"). In that case set team to that shared clan tag (e.g. "NGX"). NEVER output "Team 1"/"Team 2" when player names are visible; use "Team N" only if no player name or tag is readable at all.',
    '- players = array with the in-game name of EACH player of that team exactly as written (keep the clan tag / prefix / symbols before the name, e.g. "NGX丨Ali"). Use [] if the player names are not visible. Never invent names. Inside JSON strings never output a backslash or a double quote: replace them with / and a single quote.',
    '- Several screenshots may belong to the same match (different parts of the list): merge them, never repeat a rank.',
    '- Do not invent teams or numbers you cannot see. Digits only for rank and kills.',
    known.length ? `Registered team names (if a screenshot name clearly matches one, use that exact spelling): ${known.join(' | ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  const text = await callAI(system, 'Extract the team standings from these screenshots.', {
    images,
    json: true,
    maxTokens: 4000,
    temperature: 0,
    timeoutMs: 240000,
    retries: 2,
  });
  const rows = parseStandings(text);
  for (const r of rows) {
    const n = normTeam(r.team);
    if (!n) continue;
    const hit = d.slots.filter(Boolean).find((t) => { const k = normTeam(t.team); return k === n || (n.length >= 2 && (k.startsWith(n) || n.startsWith(k)) && k.length >= 2); });
    if (hit) r.team = hit.team;
  }
  return rows;
}

function computeTotals(d) {
  const sc = d.scrimScoring;
  const map = new Map();
  for (const m of Object.values(d.scrimResults.matches)) {
    for (const r of m.rows) {
      const key = normTeam(r.team);
      const t = map.get(key) || { team: r.team, place: 0, kills: 0, wins: 0, matches: 0, points: 0 };
      const ok = rowCounts(r);
      const pp = ok ? sc.placement[r.rank - 1] || 0 : 0;
      const kk = ok ? r.kills : 0;
      t.place += pp;
      t.kills += kk;
      t.points += pp + kk * sc.kill;
      t.matches += 1;
      if (r.rank === 1) t.wins += 1;
      map.set(key, t);
    }
  }
  // ترتيب: النقط ← عدد الفوز ← نقط المركز ← الكيلز
  return [...map.values()].sort(
    (a, b) => b.points - a.points || b.wins - a.wins || b.place - a.place || b.kills - a.kills || a.team.localeCompare(b.team)
  );
}

const cell = (v, n) => String(v).padStart(n);
const nameCell = (v) => {
  const t = String(v);
  return (t.length > 16 ? `${t.slice(0, 15)}…` : t).padEnd(16);
};

function matchTable(d, rows) {
  const sc = d.scrimScoring;
  const lines = [`${cell('#', 2)} ${'TEAM'.padEnd(16)} ${cell('K', 3)} ${cell('PTS', 4)}`];
  for (const r of rows) {
    const ok = rowCounts(r);
    const pts = ok ? (sc.placement[r.rank - 1] || 0) + r.kills * sc.kill : 0;
    lines.push(`${cell(r.rank, 2)} ${nameCell(r.team)} ${cell(r.kills, 3)} ${cell(pts, 4)}${ok ? '' : ' X'}`);
  }
  const bad = rows.filter((r) => !rowCounts(r));
  const note = bad.length ? `\n⚠️ X = مش موحدين (أقل من لاعبين بنفس التاج) فمحسوبلهمش نقط: ${bad.map((r) => r.team).join('، ')}\nغلط؟ \`/calc fix\` وحط counted = نعم` : '';
  return '```\n' + lines.join('\n') + '\n```' + note;
}

function totalsTable(list) {
  const lines = [`${cell('#', 2)} ${'TEAM'.padEnd(16)} ${cell('P', 3)} ${cell('K', 3)} ${cell('PTS', 4)}`];
  list.forEach((t, idx) => {
    lines.push(`${cell(idx + 1, 2)} ${nameCell(t.team)} ${cell(t.place, 3)} ${cell(t.kills, 3)} ${cell(t.points, 4)}`);
  });
  return '```\n' + lines.join('\n') + '\n```';
}

handlers.calc = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();
  const matches = d.scrimResults.matches;

  if (sub === 'add') {
    const match = String(i.options.getInteger('match', true));
    const atts = [];
    for (let n = 1; n <= 8; n++) {
      const a = i.options.getAttachment(`image${n}`);
      if (a) atts.push(a);
    }
    if (!atts.length) return i.editReply('❌ ابعت صورة واحدة على الأقل.');

    await i.editReply(`📸 بقرا **${atts.length}** اسكرين لماتش **${match}**… لحظة.`);

    let rows;
    try {
      rows = await extractStandings(d, await loadImages(atts));
    } catch (e) {
      return i.editReply(`❌ ${String(e.message || e).slice(0, 300)}`);
    }
    const used = new Set();
    for (const r of rows) {
      r.team = canonicalTeam(d, r.team, used);
      used.add(r.team);
    }
    rows.sort((a, b) => a.rank - b.rank);
    matches[match] = { rows, at: Date.now() };
    save();

    const sc = d.scrimScoring;
    const embed = new EmbedBuilder()
      .setColor(0x2ecc71)
      .setAuthor({ name: orgLabel(i.guild) })
      .setTitle(`✅ ماتش ${match} — اتسجل`)
      .setDescription(matchTable(d, rows).slice(0, 3900))
      .addFields(
        { name: '📸 الاسكرينات', value: `${atts.length} / 8`, inline: true },
        { name: '👥 الفرق المقروءة', value: String(rows.length), inline: true },
        { name: '📐 النظام', value: `مراكز ${sc.placement.join('-')} | الكيل = ${sc.kill}`, inline: true }
      )
      .setFooter({ text: 'راجع الأرقام قبل النشر • غلط؟ /calc fix • خلصت؟ /calc show' });
    return i.editReply({ content: null, embeds: [embed] });
  }

  if (sub === 'fix') {
    const mk = String(i.options.getInteger('match', true));
    const m = matches[mk];
    if (!m) return i.editReply('❌ الماتش ده مش متسجل.');
    const team = i.options.getString('team', true).trim();
    const key = normTeam(team);
    const rank = i.options.getInteger('rank');
    const kills = i.options.getInteger('kills');
    const counted = i.options.getBoolean('counted');
    const idx = m.rows.findIndex((r) => normTeam(r.team) === key);

    if (i.options.getBoolean('delete')) {
      if (idx < 0) return i.editReply('❌ التيم ده مش في الماتش.');
      m.rows.splice(idx, 1);
    } else {
      if (idx < 0 && (rank === null || kills === null)) {
        return i.editReply('❌ التيم مش موجود في الماتش ده. اكتب rank و kills عشان تضيفه.');
      }
      if (rank !== null && m.rows.some((r, k) => r.rank === rank && k !== idx)) {
        return i.editReply('❌ الترتيب ده محجوز لفريق تاني في الماتش.');
      }
      if (idx < 0) m.rows.push({ team: canonicalTeam(d, team), rank, kills });
      else {
        if (rank !== null) m.rows[idx].rank = rank;
        if (kills !== null) m.rows[idx].kills = kills;
        if (counted !== null) m.rows[idx].override = counted;
      }
    }
    m.rows.sort((a, b) => a.rank - b.rank);
    save();
    return i.editReply(`✅ ماتش **${mk}** بعد التعديل:\n${matchTable(d, m.rows)}`);
  }

  if (sub === 'list') {
    const keys = Object.keys(matches).sort((a, b) => Number(a) - Number(b));
    if (!keys.length) return i.editReply('مفيش ماتشات متسجلة. استخدم `/calc add`.');
    const lines = keys.map((k) => `• ماتش **${k}** — ${matches[k].rows.length} فريق`);
    return i.editReply(`${lines.join('\n')}\n📐 النظام: ${d.scrimScoring.placement.join('-')} | الكيل = ${d.scrimScoring.kill}`);
  }

  if (sub === 'setup') {
    const raw = (i.options.getString('placement') || '').trim();
    const kill = i.options.getInteger('kill');
    if (!raw && kill === null) return i.editReply('❌ حدد placement أو kill.');
    if (raw) {
      const nums = raw.split(/[,\s،]+/).filter(Boolean).map(Number);
      if (!nums.length || nums.length > 25 || nums.some((n) => !Number.isInteger(n) || n < 0 || n > 200)) {
        return i.editReply('❌ placement لازم يكون أرقام بينها فاصلة، مثلًا: 10,6,5,4,3,2,1,1');
      }
      d.scrimScoring.placement = nums;
    }
    if (kill !== null) d.scrimScoring.kill = kill;
    save();
    return i.editReply(`✅ النظام: نقط المراكز ${d.scrimScoring.placement.join('-')} (والباقي 0) | نقطة الكيل = ${d.scrimScoring.kill}`);
  }

  if (sub === 'reset') {
    const match = i.options.getInteger('match');
    if (match !== null) {
      if (!matches[String(match)]) return i.editReply('❌ الماتش ده مش متسجل.');
      delete matches[String(match)];
      save();
      return i.editReply(`✅ تم مسح ماتش ${match}.`);
    }
    d.scrimResults.matches = {};
    save();
    return i.editReply('✅ تم مسح كل ماتشات النتيجة.');
  }

  // show: ينشر الترتيب النهائي
  const totals = computeTotals(d);
  if (!totals.length) return i.editReply('❌ مفيش ماتشات متسجلة. استخدم `/calc add` الأول.');
  const top = i.options.getInteger('top') ?? 25;
  const list = totals.slice(0, top);
  const medals = ['🥇', '🥈', '🥉'];
  const head = list
    .slice(0, 3)
    .map((t, idx) => `${medals[idx]} **${t.team}** — **${t.points}** نقطة`)
    .join('\n');

  const att = i.options.getAttachment('image');
  let file = null;
  if (att) {
    if (!att.contentType || !att.contentType.startsWith('image/')) return i.editReply('❌ لازم تبعت صورة.');
    const buf = await downloadImage(att.url);
    file = { buf, name: `points.${detectImageExt(buf)}` };
  }

  const title = (i.options.getString('title') || 'SCRIM RESULTS').trim().slice(0, 60);
  const matchCount = Object.keys(matches).length;
  const embed = new EmbedBuilder()
    .setColor(0xf1c40f)
    .setAuthor({ name: orgLabel(i.guild) })
    .setTitle(`🏆 ${title}`)
    .setDescription(`${head}\n${totalsTable(list)}`.slice(0, 4000))
    .addFields({
      name: '📐 النظام',
      value: `P = نقط المركز (${d.scrimScoring.placement.join('-')}) • K = كيلز (×${d.scrimScoring.kill}) • ${matchCount} ماتش`,
    })
    .setFooter({ text: formatNow() });
  if (file) embed.setImage(`attachment://${file.name}`);

  const picked = i.options.getChannel('channel');
  const ch = picked ? await i.guild.channels.fetch(picked.id).catch(() => null) : i.channel;
  if (!ch || !ch.isTextBased()) return i.editReply('❌ تعذر الوصول إلى الروم.');
  const role = i.options.getRole('mention_role');
  await ch.send({
    content: role ? `<@&${role.id}>` : undefined,
    embeds: [embed],
    files: file ? [new AttachmentBuilder(file.buf, { name: file.name })] : [],
    allowedMentions: role ? { roles: [role.id] } : { parse: [] },
  });
  return i.editReply(`✅ تم نشر النتيجة في <#${ch.id}>`);
};

// ======================= إضافات: ماب عشوائي / ترتيب / تذكير / بحث فريق =======================
// ---- تذكير السكريم ----
function scrimRegisteredCaptains(d) {
  const ids = new Set();
  for (const s of d.slots) if (s && s.captainId) ids.add(s.captainId);
  return [...ids];
}

async function sendScrimReminder(guild, d, r, scrimAt) {
  const chId = r.channelId || (d.slotSetup && d.slotSetup.channelId);
  const ch = chId ? await guild.channels.fetch(chId).catch(() => null) : null;
  if (!ch || !ch.isTextBased()) return console.error('⚠️ تذكير السكريم: الروم مش متاح');
  const unix = Math.floor(scrimAt / 1000);
  const ids = scrimRegisteredCaptains(d).slice(0, 80);
  const head = `⏰ **تذكير السكريم**\nالسكريم هيبدأ <t:${unix}:R> (<t:${unix}:t>) — جهّزوا فرقكم! 🎮${r.message ? '\n' + r.message : ''}`;
  const mentions = ids.map((id) => `<@${id}>`).join(' ');
  const content = (mentions ? `${head}\n${mentions}` : head).slice(0, 2000);
  await ch.send({ content, allowedMentions: { users: ids } }).catch((e) => console.error('⚠️ تعذر إرسال التذكير:', e.message));
}

let checkingReminders = false;
async function checkScrimReminders() {
  if (checkingReminders) return;
  checkingReminders = true;
  try {
    const now = Date.now();
    const cairo = cairoNow();
    for (const [guildId, d] of Object.entries(db)) {
      if (!Array.isArray(d.scrimReminders) || !d.scrimReminders.length) continue;
      const guild = client.guilds.cache.get(guildId);
      if (!guild) continue;
      const keep = [];
      let changed = false;
      for (const r of d.scrimReminders) {
        const before = (r.minutesBefore || 30) * 60000;
        if (r.daily) {
          keep.push(r);
          const [hh, mm] = r.time.split(':').map(Number);
          const target = hh * 60 + mm;
          if (r.lastDate === cairo.date || cairo.minutes < target - (r.minutesBefore || 30) || cairo.minutes >= target) continue;
          r.lastDate = cairo.date;
          changed = true;
          const left = target - cairo.minutes;
          await sendScrimReminder(guild, d, r, now + left * 60000);
        } else if (now >= r.at - before) {
          changed = true; // بيتشال في كل الحالات
          if (now < r.at) await sendScrimReminder(guild, d, r, r.at);
        } else keep.push(r);
      }
      if (changed) {
        d.scrimReminders = keep;
        save();
      }
    }
  } catch (e) {
    console.error('⚠️ خطأ في تذكيرات السكريم:', e);
  } finally {
    checkingReminders = false;
  }
}

function nextDailyAt(time) {
  const [hh, mm] = time.split(':').map(Number);
  const cairo = cairoNow();
  let delta = hh * 60 + mm - cairo.minutes;
  if (delta <= 0) delta += 1440;
  return Math.floor(Date.now() / 60000) * 60000 + delta * 60000;
}

handlers.scrimremind = async (i) => {
  const d = guildData(i.guild.id);
  d.scrimReminders ??= [];
  const sub = i.options.getSubcommand();

  if (sub === 'list') {
    if (!d.scrimReminders.length) return i.editReply('📭 مفيش تذكيرات متسجلة.');
    return i.editReply(
      d.scrimReminders
        .map((r) =>
          r.daily
            ? `• 🔁 كل يوم السكريم الساعة **${r.time}** (قبلها ${r.minutesBefore || 30} د)`
            : `• السكريم <t:${Math.floor(r.at / 1000)}:F> (قبله ${r.minutesBefore || 30} د)`
        )
        .join('\n')
    );
  }
  if (sub === 'cancel') {
    const n = d.scrimReminders.length;
    d.scrimReminders = [];
    save();
    return i.editReply(n ? `🗑️ تم إلغاء ${n} تذكير.` : '📭 مفيش تذكيرات يتلغي.');
  }

  const timeStr = (i.options.getString('time') || '').trim();
  const afterMin = i.options.getInteger('after_minutes');
  const daily = i.options.getBoolean('daily') ?? false;
  const minutesBefore = i.options.getInteger('minutes_before') ?? 30;
  const message = (i.options.getString('message') || '').replace(/\\n/g, '\n').trim().slice(0, 500);
  const picked = i.options.getChannel('channel');
  const channelId = (picked && picked.id) || (d.slotSetup && d.slotSetup.channelId);
  if (!channelId) return i.editReply('❌ حدد channel أو استخدم /slotsetup set الأول.');
  if (!timeStr && !afterMin) return i.editReply('❌ اكتب time (مثلًا 21:00) أو after_minutes.');

  const base = { id: Date.now().toString(36), channelId, message, minutesBefore };
  if (daily) {
    const m = timeStr.match(/^(\d{1,2}):(\d{2})$/);
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return i.editReply('❌ الفتح اليومي محتاج time بصيغة HH:MM مثلًا 21:00');
    const t = Number(m[1]) * 60 + Number(m[2]);
    if (t < minutesBefore) return i.editReply(`❌ الميعاد لازم يكون بعد ${minutesBefore} دقيقة من منتصف الليل على الأقل.`);
    d.scrimReminders.push({ ...base, daily: true, time: `${String(m[1]).padStart(2, '0')}:${m[2]}`, lastDate: null });
    save();
    return i.editReply(`🔁 تمام، كل يوم هتتبعت تذكير قبل سكريم الساعة **${m[1].padStart(2, '0')}:${m[2]}** (القاهرة) بـ ${minutesBefore} دقيقة في <#${channelId}>.`);
  }

  let at;
  if (timeStr) {
    const m = timeStr.match(/^(\d{1,2}):(\d{2})$/);
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return i.editReply('❌ الوقت لازم يكون بصيغة HH:MM مثلًا 21:30');
    at = nextDailyAt(`${m[1]}:${m[2]}`);
  } else at = Date.now() + afterMin * 60000;
  d.scrimReminders.push({ ...base, at });
  save();
  const unix = Math.floor(at / 1000);
  return i.editReply(`⏰ تمام، التذكير هيتبعت لكباتن الفرق المسجلة قبل السكريم بـ ${minutesBefore} دقيقة (السكريم <t:${unix}:F>) في <#${channelId}>.`);
};

handlers.nextscrim = async (i) => {
  const d = guildData(i.guild.id);
  const list = (d.scrimReminders || []).map((r) => (r.daily ? nextDailyAt(r.time) : r.at)).filter((t) => t > Date.now());
  if (!list.length) return i.editReply('📭 مفيش سكريم متسجل. الأدمن يستخدم `/scrimremind set`.');
  const at = Math.min(...list);
  const unix = Math.floor(at / 1000);
  return i.editReply(`⏳ السكريم الجاي: <t:${unix}:F> — يبدأ <t:${unix}:R>`);
};

handlers.team = async (i) => {
  const d = guildData(i.guild.id);
  const q = normTeam(i.options.getString('name') || '');
  const cap = i.options.getUser('captain');
  if (!q && !cap) return i.editReply('❌ اكتب name أو اختار captain.');
  const hits = [];
  d.slots.forEach((s, idx) => {
    if (!s) return;
    if ((q && normTeam(s.team).includes(q)) || (cap && s.captainId === cap.id)) hits.push(`• سلوت **${idx + 1}** — **${s.team}**${s.captainId ? ` — <@${s.captainId}>` : ''}`);
  });
  (d.waitlist || []).forEach((s, idx) => {
    if (!s) return;
    if ((q && normTeam(s.team).includes(q)) || (cap && s.captainId === cap.id)) hits.push(`• انتظار **#${idx + 1}** — **${s.team}**${s.captainId ? ` — <@${s.captainId}>` : ''}`);
  });
  if (!hits.length) return i.editReply('❌ مفيش فريق مطابق في السلوتات أو الانتظار.');
  const totals = computeTotals(d);
  const rows = totals.map((t, idx) => ({ ...t, pos: idx + 1 }));
  const extra = (q ? rows.filter((t) => normTeam(t.team).includes(q)) : []).slice(0, 3).map((t) => `📊 ${t.team}: المركز **${t.pos}** — **${t.points}** نقطة (${t.kills} كيل)`);
  return i.editReply({ content: [...hits.slice(0, 15), ...extra].join('\n').slice(0, 1900), allowedMentions: { parse: [] } });
};

// ======================= الحماية التلقائية (AutoMod) =======================
const DEFAULT_BAD_WORDS = [
  'fuck', 'fucking', 'motherfucker', 'shit', 'bitch', 'asshole', 'bastard', 'cunt', 'dick', 'pussy', 'whore', 'slut',
  'كسمك', 'كس امك', 'كس امه', 'كسختك', 'ابن الكلب', 'متناك', 'متناكه', 'خول', 'عرص', 'شرموط', 'شرموطه', 'ابن الشرموطه',
  'ابن المتناكه', 'منيك', 'منيوك', 'يلعن ابوك', 'يلعن دينك', 'ايرك', 'احا',
];
const DEFAULT_LADDER = [
  { strike: 1, action: 'warn' },
  { strike: 2, action: 'timeout', minutes: 10 },
  { strike: 3, action: 'timeout', minutes: 60 },
  { strike: 4, action: 'timeout', minutes: 1440 },
  { strike: 5, action: 'kick' },
];
const ACTION_AR = { warn: 'تحذير', timeout: 'تايم أوت', kick: 'طرد', ban: 'باند' };

// تبسيط النص عشان التحايل (تشكيل، حروف مكررة، أرقام بدل حروف...) ما يعديش
function normText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/@/g, 'a')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/\$/g, 's')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/(.)\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function findBadWord(text, list) {
  const norm = normText(text);
  if (!norm) return null;
  const tokens = norm.split(' ');
  const padded = ` ${norm} `;
  for (const raw of list) {
    const w = normText(raw);
    if (!w) continue;
    if (w.includes(' ')) {
      if (padded.includes(` ${w} `)) return raw;
      continue;
    }
    const arabic = /[\u0600-\u06FF]/.test(w);
    // كلمة كاملة، أو في العربي مع بادئة شائعة (و / ف / ب / ل / ك + ال) زي: والخول
    const prefixed = arabic ? new RegExp(`^[وفبلك]?(?:ال)?${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) : null;
    if (tokens.some((t) => t === w || (prefixed && prefixed.test(t)))) return raw;
  }
  return null;
}

const INVITE_RE = /(?:discord(?:app)?\.com\/invite|discord\.gg|dsc\.gg|discord\.me)\/?[\w-]*/i;
const URL_RE = /(?:https?:\/\/|www\.)[^\s<>]+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|gg|io|me|tv|xyz|ly|to|co|app|dev|info|link|site|online|store|shop|ru|cc|fun|club)\b(?:\/[^\s<>]*)?/gi;

function hostOf(link) {
  try {
    return new URL(/^https?:\/\//i.test(link) ? link : `http://${link}`).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

// mode: invites (دعوات ديسكورد بس) أو all (أي لينك ما عدا المسموح)
function findLinkViolation(text, links) {
  if (INVITE_RE.test(text)) return { kind: 'invite', host: 'discord invite' };
  if (links.mode !== 'all') return null;
  for (const m of text.match(URL_RE) || []) {
    const host = hostOf(m);
    if (!host) continue;
    const allowed = links.allow.some((a) => host === a || host.endsWith(`.${a}`));
    if (!allowed) return { kind: 'link', host };
  }
  return null;
}

const spamTrack = new Map();

function trackSpam(message, cfg) {
  const key = `${message.guild.id}:${message.author.id}`;
  const now = Date.now();
  const rec = spamTrack.get(key) || { msgs: [] };
  rec.msgs = rec.msgs.filter((m) => now - m.at < 30000);
  const norm = normText(message.content || '');
  rec.msgs.push({ id: message.id, channelId: message.channel.id, at: now, norm });
  spamTrack.set(key, rec);

  const mentions = message.mentions ? (message.mentions.users ? message.mentions.users.size : 0) + (message.mentions.roles ? message.mentions.roles.size : 0) : 0;
  const recent = rec.msgs.filter((m) => now - m.at < cfg.seconds * 1000);
  let hit = null;
  if (mentions >= cfg.mentions) {
    hit = { type: 'منشن جماعي', detail: `${mentions} منشن في رسالة`, ids: [message.id] };
  } else if (recent.length >= cfg.messages) {
    hit = { type: 'سبام (رسايل كتير بسرعة)', detail: `${recent.length} رسالة في ${cfg.seconds} ثانية`, ids: recent.map((m) => m.id) };
  } else if (norm) {
    const same = rec.msgs.filter((m) => m.norm === norm);
    if (same.length >= cfg.duplicates) hit = { type: 'سبام (نفس الرسالة متكررة)', detail: `${same.length} مرة`, ids: same.map((m) => m.id) };
  }
  if (hit) {
    hit.ids = hit.ids.filter((id) => rec.msgs.some((m) => m.id === id && m.channelId === message.channel.id));
    if (!hit.ids.includes(message.id)) hit.ids.push(message.id);
    rec.msgs = []; // نبدأ من جديد عشان ما تتكررش العقوبة على نفس الدفعة
  }
  return hit;
}

function isAutomodExempt(message, am) {
  const m = message.member;
  if (!m) return true;
  if (am.exemptChannels.includes(message.channel.id)) return true;
  if (m.id === message.guild.ownerId) return true;
  if (m.permissions && (m.permissions.has(P.Administrator) || m.permissions.has(P.ManageMessages))) return true;
  return am.exemptRoles.some((r) => m.roles.cache.has(r));
}

async function punishAutomod(message, d, violation, ids) {
  const am = d.automod;
  const uid = message.author.id;
  const member = message.member;

  if (am.deleteMessage) {
    if (ids && ids.length > 1) {
      await message.channel.bulkDelete(ids, true).catch(() => message.delete().catch(() => null));
    } else {
      await message.delete().catch(() => null);
    }
  }

  const rec = (am.strikes[uid] = am.strikes[uid] || { count: 0, last: 0 });
  if (Date.now() - rec.last > am.resetHours * 3600 * 1000) rec.count = 0;
  rec.count += 1;
  rec.last = Date.now();

  const step = [...am.ladder].sort((a, b) => a.strike - b.strike).filter((s) => s.strike <= rec.count).pop() || { action: 'warn' };
  let actionText = ACTION_AR.warn;
  let failed = false;
  const why = `AutoMod: ${violation.type}`;
  try {
    if (step.action === 'timeout') {
      const minutes = Math.min(step.minutes || 10, 40320);
      if (member.moderatable) {
        await member.timeout(minutes * 60 * 1000, why);
        actionText = `${ACTION_AR.timeout} ${minutes} دقيقة`;
      } else failed = true;
    } else if (step.action === 'kick') {
      if (member.kickable) {
        await member.kick(why);
        actionText = ACTION_AR.kick;
      } else failed = true;
    } else if (step.action === 'ban') {
      if (member.bannable) {
        await member.ban({ reason: why });
        actionText = ACTION_AR.ban;
      } else failed = true;
    }
  } catch {
    failed = true;
  }

  d.warnings[uid] ??= [];
  d.warnings[uid].push({ reason: why, by: client.user.id, at: Date.now() });
  save();

  const notice = await message.channel
    .send({
      content: `⚠️ <@${uid}> ${violation.type}.\n🔨 ${actionText} • مخالفة رقم **${rec.count}**${failed ? '\n(تعذر تنفيذ العقوبة: صلاحيات البوت)' : ''}`,
      allowedMentions: { users: [uid] },
    })
    .catch(() => null);
  if (notice) setTimeout(() => botDelete(notice), 8000);

  if (am.logChannelId) {
    const log = await message.guild.channels.fetch(am.logChannelId).catch(() => null);
    if (log && log.isTextBased()) {
      const embed = new EmbedBuilder()
        .setColor(0xe67e22)
        .setAuthor({ name: orgLabel(message.guild) })
        .setTitle('🛡️ AutoMod')
        .addFields(
          { name: 'العضو', value: `<@${uid}> (${uid})`, inline: true },
          { name: 'المخالفة', value: `${violation.type}${violation.detail ? ` — ${violation.detail}` : ''}`, inline: true },
          { name: 'العقوبة', value: `${actionText} • رقم ${rec.count}${failed ? ' (فشل)' : ''}`, inline: true },
          { name: 'الروم', value: `<#${message.channel.id}>`, inline: true },
          { name: 'الرسالة', value: String(message.content || '(من غير نص)').slice(0, 900) || '—' }
        )
        .setFooter({ text: formatNow() });
      await log.send({ embeds: [embed], allowedMentions: { parse: [] } }).catch(() => null);
    }
  }
}

// بيرجّع true لو الرسالة اتعاقب عليها (فيتوقف باقي المعالجة)
async function handleAutomod(message, d, edited = false) {
  const am = d.automod;
  if (!am.enabled || isAutomodExempt(message, am)) return false;
  const text = message.content || '';

  let violation = null;
  let ids = null;
  if (am.words.enabled && text) {
    const w = findBadWord(text, am.words.list);
    if (w) violation = { type: 'ألفاظ ممنوعة', detail: null };
  }
  if (!violation && am.links.mode !== 'off' && text) {
    const l = findLinkViolation(text, am.links);
    if (l) violation = { type: l.kind === 'invite' ? 'لينك دعوة سيرفر' : 'لينكات ممنوعة', detail: l.host };
  }
  if (!violation && !edited && am.spam.enabled) {
    const sp = trackSpam(message, am.spam);
    if (sp) {
      violation = { type: sp.type, detail: sp.detail };
      ids = sp.ids;
    }
  }
  if (!violation) return false;
  await punishAutomod(message, d, violation, ids);
  return true;
}

handlers.automod = async (i) => {
  const d = guildData(i.guild.id);
  const am = d.automod;
  const sub = i.options.getSubcommand();

  const status = () => {
    const ladder = [...am.ladder].sort((a, b) => a.strike - b.strike)
      .map((s) => `${s.strike} ← ${ACTION_AR[s.action]}${s.action === 'timeout' ? ` ${s.minutes} د` : ''}`).join(' | ');
    return (
      `🛡️ الحماية: ${am.enabled ? 'شغالة ✅' : 'مقفولة'}\n` +
      `💬 سبام: ${am.spam.enabled ? `شغال (${am.spam.messages} رسايل في ${am.spam.seconds} ث، تكرار ${am.spam.duplicates}، منشن ${am.spam.mentions})` : 'مقفول'}\n` +
      `🤬 ألفاظ ممنوعة: ${am.words.enabled ? `شغال (${am.words.list.length} كلمة)` : 'مقفول'}\n` +
      `🔗 اللينكات: ${{ off: 'مسموحة', invites: 'دعوات ديسكورد ممنوعة', all: 'كل اللينكات ممنوعة' }[am.links.mode]}${am.links.allow.length ? ` (مسموح: ${am.links.allow.join('، ')})` : ''}\n` +
      `🗑️ مسح الرسالة: ${am.deleteMessage ? 'أيوه' : 'لأ'} | تصفير المخالفات بعد ${am.resetHours} ساعة\n` +
      `📜 العقوبات: ${ladder}\n` +
      `📋 اللوج: ${am.logChannelId ? `<#${am.logChannelId}>` : 'مفيش'}\n` +
      `✅ مستثنى: رولات ${am.exemptRoles.length ? am.exemptRoles.map((r) => `<@&${r}>`).join(' ') : '—'} | رومات ${am.exemptChannels.length ? am.exemptChannels.map((c) => `<#${c}>`).join(' ') : '—'}\n` +
      `(أصحاب صلاحية Manage Messages والأونر مستثنيين تلقائيًا)`
    );
  };
  const noPing = { parse: [] };

  if (sub === 'setup') {
    const set = (key, v) => v !== null && v !== undefined;
    let touched = false;
    const en = i.options.getBoolean('enabled');
    if (set('', en)) { am.enabled = en; touched = true; }
    const sp = i.options.getBoolean('spam');
    if (set('', sp)) { am.spam.enabled = sp; touched = true; }
    const wd = i.options.getBoolean('words');
    if (set('', wd)) { am.words.enabled = wd; touched = true; }
    const lk = i.options.getString('links');
    if (lk) { am.links.mode = lk; touched = true; }
    const n1 = i.options.getInteger('spam_messages');
    if (set('', n1)) { am.spam.messages = n1; touched = true; }
    const n2 = i.options.getInteger('spam_seconds');
    if (set('', n2)) { am.spam.seconds = n2; touched = true; }
    const dm = i.options.getBoolean('delete_message');
    if (set('', dm)) { am.deleteMessage = dm; touched = true; }
    const rh = i.options.getInteger('reset_hours');
    if (set('', rh)) { am.resetHours = rh; touched = true; }
    if (!touched) return i.editReply('❌ حدد اختيار واحد على الأقل. (مثلًا enabled:True)');
    save();
    return i.editReply({ content: `✅ تم الحفظ.\n\n${status()}`, allowedMentions: noPing });
  }

  if (sub === 'status') return i.editReply({ content: status(), allowedMentions: noPing });

  if (sub === 'word_add') {
    const w = i.options.getString('word', true).trim().toLowerCase();
    if (!normText(w)) return i.editReply('❌ الكلمة غير صحيحة.');
    if (am.words.list.some((x) => normText(x) === normText(w))) return i.editReply('ℹ️ الكلمة موجودة بالفعل.');
    am.words.list.push(w);
    save();
    return i.editReply(`✅ تمت إضافة الكلمة (${am.words.list.length} كلمة).`);
  }
  if (sub === 'word_remove') {
    const n = normText(i.options.getString('word', true));
    const before = am.words.list.length;
    am.words.list = am.words.list.filter((x) => normText(x) !== n);
    save();
    return i.editReply(before === am.words.list.length ? '❌ الكلمة مش موجودة.' : '✅ تم حذف الكلمة.');
  }
  if (sub === 'word_list') {
    return i.editReply({ content: `🤬 الكلمات الممنوعة (${am.words.list.length}):\n||${am.words.list.join('، ')}||`.slice(0, 1900), allowedMentions: noPing });
  }
  if (sub === 'word_reset') {
    am.words.list = [...DEFAULT_BAD_WORDS];
    save();
    return i.editReply(`✅ رجعت القايمة الافتراضية (${am.words.list.length} كلمة).`);
  }

  if (sub === 'link_allow') {
    const host = hostOf(i.options.getString('domain', true).trim());
    if (!host) return i.editReply('❌ الدومين غير صحيح (مثلًا youtube.com).');
    if (!am.links.allow.includes(host)) am.links.allow.push(host);
    save();
    return i.editReply(`✅ لينكات \`${host}\` مسموحة.`);
  }
  if (sub === 'link_unallow') {
    const host = hostOf(i.options.getString('domain', true).trim());
    am.links.allow = am.links.allow.filter((a) => a !== host);
    save();
    return i.editReply('✅ تم.');
  }

  if (sub === 'exempt') {
    const add = i.options.getString('action', true) === 'add';
    const role = i.options.getRole('role');
    const ch = i.options.getChannel('channel');
    if (!role && !ch) return i.editReply('❌ حدد role أو channel.');
    const toggle = (arr, id) => {
      const idx = arr.indexOf(id);
      if (add && idx < 0) arr.push(id);
      if (!add && idx >= 0) arr.splice(idx, 1);
    };
    if (role) toggle(am.exemptRoles, role.id);
    if (ch) toggle(am.exemptChannels, ch.id);
    save();
    return i.editReply(add ? '✅ تم الاستثناء.' : '✅ تم إلغاء الاستثناء.');
  }

  if (sub === 'penalty') {
    const strike = i.options.getInteger('strike', true);
    const action = i.options.getString('action', true);
    const minutes = i.options.getInteger('minutes');
    if (action === 'timeout' && !minutes) return i.editReply('❌ حدد minutes مع التايم أوت.');
    am.ladder = am.ladder.filter((s) => s.strike !== strike);
    am.ladder.push(action === 'timeout' ? { strike, action, minutes } : { strike, action });
    save();
    return i.editReply(`✅ المخالفة رقم ${strike} ← ${ACTION_AR[action]}${action === 'timeout' ? ` ${minutes} دقيقة` : ''}`);
  }
  if (sub === 'penalty_reset') {
    am.ladder = DEFAULT_LADDER.map((s) => ({ ...s }));
    save();
    return i.editReply('✅ رجعت العقوبات الافتراضية: تحذير ← 10 د ← ساعة ← يوم ← طرد.');
  }

  if (sub === 'strikes' || sub === 'clear_strikes') {
    const user = i.options.getUser('member', true);
    if (sub === 'clear_strikes') {
      delete am.strikes[user.id];
      save();
      return i.editReply({ content: `✅ تم تصفير مخالفات <@${user.id}>`, allowedMentions: noPing });
    }
    const rec = am.strikes[user.id];
    return i.editReply({
      content: rec ? `⚠️ <@${user.id}> — **${rec.count}** مخالفة (آخرها <t:${Math.floor(rec.last / 1000)}:R>)` : `✅ <@${user.id}> معندوش مخالفات.`,
      allowedMentions: noPing,
    });
  }

  // log_channel
  const ch = i.options.getChannel('channel');
  am.logChannelId = ch ? ch.id : null;
  save();
  return i.editReply(ch ? `✅ اللوج هيتبعت في <#${ch.id}>` : '✅ تم إيقاف اللوج.');
};

handlers.giverole = (i) => changeRoles(i, 'add');
handlers.removerole = (i) => changeRoles(i, 'remove');

handlers.autophoto = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();
  const ch = i.options.getChannel('channel', true);

  if (sub === 'off') {
    const entry = normalizePhoto(d.autophoto[ch.id]);
    if (!entry) return i.editReply('❌ مفيش صورة تلقائية في الروم ده.');
    fs.rmSync(path.join(DATA_DIR, entry.file), { force: true });
    delete d.autophoto[ch.id];
    save();
    return i.editReply(`✅ تم إيقاف الصورة التلقائية في <#${ch.id}>`);
  }

  const att = i.options.getAttachment('image', true);
  if (!att.contentType || !att.contentType.startsWith('image/')) {
    return i.editReply('❌ لازم تبعت صورة.');
  }
  const res = await fetch(att.url);
  if (!res.ok) throw new Error('تعذر تحميل الصورة');
  const buf = Buffer.from(await res.arrayBuffer());
  const file = `autophoto_${ch.id}${path.extname(att.name || '') || '.png'}`;
  fs.writeFileSync(path.join(DATA_DIR, file), buf);
  const delay = i.options.getInteger('delay') ?? 0;
  const embed = i.options.getBoolean('embed') ?? false;
  const reply = i.options.getBoolean('reply') ?? false;
  d.autophoto[ch.id] = { file, delay, embed, reply };
  save();
  return i.editReply(
    `✅ هيتم إرسال الصورة في <#${ch.id}> ${delay ? `بعد ${delay} ثانية من كل رسالة` : 'فورًا بعد كل رسالة'}` +
      `${embed ? ' (داخل embed)' : ''}${reply ? ' (كرد على الرسالة)' : ' (رسالة منفصلة)'}`
  );
};

handlers.autoreply = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();

  if (sub === 'add') {
    const trigger = i.options.getString('word', true).trim().toLowerCase();
    const reply = i.options.getString('reply') || '';
    const imgAtt = i.options.getAttachment('image');
    if (!reply && !imgAtt && !i.options.getString('channel_action')) {
      return i.editReply('❌ لازم تحط رد أو صورة أو إجراء على القناة.');
    }
    let imageFile = null;
    if (imgAtt) {
      if (!(imgAtt.contentType || '').startsWith('image/')) return i.editReply('❌ الملف لازم يكون صورة.');
      if (imgAtt.size > 8 * 1024 * 1024) return i.editReply('❌ الصورة أكبر من 8MB.');
      try {
        const res = await fetch(imgAtt.url);
        if (!res.ok) throw new Error('http ' + res.status);
        const dir = path.join(DATA_DIR, 'autoreply_imgs');
        fs.mkdirSync(dir, { recursive: true });
        const ext = (path.extname(imgAtt.name || '') || '.png').replace(/[^.\w]/g, '');
        imageFile = `${i.guild.id}_${Date.now()}${ext}`;
        fs.writeFileSync(path.join(dir, imageFile), Buffer.from(await res.arrayBuffer()));
      } catch (e) {
        return i.editReply('❌ مقدرتش أحمل الصورة، جرب تاني.');
      }
    }
    const rule = {
      trigger,
      reply,
      imageFile,
      deleteOriginal: i.options.getBoolean('delete_original') ?? false,
      channelAction: i.options.getString('channel_action') || null,
    };
    const idx = d.autoreply.rules.findIndex((r) => r.trigger === trigger);
    if (idx >= 0) d.autoreply.rules[idx] = rule;
    else d.autoreply.rules.push(rule);
    save();
    const extras = [];
    if (rule.imageFile) extras.push('صورة');
    if (rule.deleteOriginal) extras.push('مسح الرسالة الأصلية');
    if (rule.channelAction) extras.push(rule.channelAction === 'lock' ? 'قفل القناة' : 'فتح القناة');
    return i.editReply(`✅ تم حفظ الرد على: \`${trigger}\`${extras.length ? `\n➕ ${extras.join(' + ')}` : ''}`);
  }

  if (sub === 'remove') {
    const trigger = i.options.getString('word', true).trim().toLowerCase();
    const before = d.autoreply.rules.length;
    d.autoreply.rules = d.autoreply.rules.filter((r) => r.trigger !== trigger);
    save();
    return i.editReply(before === d.autoreply.rules.length ? '❌ الكلمة دي مش موجودة.' : `✅ تم حذف: \`${trigger}\``);
  }

  if (!d.autoreply.rules.length) return i.editReply('مفيش ردود تلقائية لسه.');
  const lines = d.autoreply.rules
    .map((r) => {
      const tags = [];
      if (r.deleteOriginal) tags.push('🗑️');
      if (r.channelAction) tags.push(r.channelAction === 'lock' ? '🔒' : '🔓');
      if (r.imageFile) tags.push('🖼️');
      return `• \`${r.trigger}\` ← ${r.reply || '(بدون نص)'} ${tags.join(' ')}`;
    })
    .join('\n');
  return i.editReply({ content: lines.slice(0, 1900), allowedMentions: { parse: [] } });
};

handlers.repeat = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();

  if (sub === 'set') {
    const ch = i.options.getChannel('channel', true);
    d.repeat[ch.id] = {
      deleteOriginal: i.options.getBoolean('delete_original') ?? false,
      deleteImage: i.options.getBoolean('delete_image') ?? false,
      manager: i.options.getBoolean('manager') ?? false,
    };
    save();
    const r = d.repeat[ch.id];
    const extras = [];
    if (r.deleteOriginal) extras.push('حذف الرسالة الأصلية');
    if (r.deleteImage) extras.push('حذف الصورة');
    if (r.manager) extras.push('Manager + منشن');
    return i.editReply(`✅ أي رسالة في <#${ch.id}> هيتم تكرارها${extras.length ? `\n➕ ${extras.join(' + ')}` : ''}`);
  }

  if (sub === 'off') {
    const ch = i.options.getChannel('channel', true);
    if (!d.repeat[ch.id]) return i.editReply('❌ التكرار مش مفعّل في الروم ده.');
    delete d.repeat[ch.id];
    save();
    return i.editReply(`✅ تم إيقاف التكرار في <#${ch.id}>`);
  }

  const entries = Object.entries(d.repeat);
  if (!entries.length) return i.editReply('مفيش رومات مفعّل فيها التكرار.');
  return i.editReply(
    entries
      .map(([id, r]) => `• <#${id}> ${r.deleteOriginal ? '🗑️' : ''}${r.deleteImage ? '🖼️❌' : ''}${r.manager ? '👤' : ''}`)
      .join('\n')
  );
};

// ---- أدوات الرد التلقائي والتكرار ----
async function runAutoReply(message, rule) {
  const payload = { allowedMentions: { parse: [], repliedUser: false } };
  if (rule.reply) payload.content = rule.reply;
  if (rule.imageFile) {
    try {
      payload.files = [new AttachmentBuilder(path.join(DATA_DIR, 'autoreply_imgs', path.basename(rule.imageFile)))];
    } catch {
      // الصورة مش موجودة
    }
  }
  const hasPayload = !!(payload.content || payload.files);

  if (rule.deleteOriginal) {
    if (hasPayload) await message.channel.send(payload).catch(() => null);
    await botDelete(message);
  } else if (hasPayload) {
    await message.reply(payload).catch(() => null);
  }

  if (rule.channelAction && message.channel.permissionOverwrites) {
    await message.channel.permissionOverwrites
      .edit(message.guild.roles.everyone, { SendMessages: rule.channelAction === 'lock' ? false : null })
      .catch((e) => console.error('⚠️ تعذر تغيير صلاحيات القناة:', e.message));
  }
}

async function handleRepeat(message, rep) {
  const text = (message.content || '').trim().slice(0, rep.manager ? 1900 : 2000);

  const files = [];
  for (const att of message.attachments.values()) {
    if (files.length >= 10) break;
    if (rep.deleteImage && att.contentType?.startsWith('image/')) continue;
    if (att.size > 20 * 1024 * 1024) continue;
    try {
      const res = await fetch(att.url);
      if (!res.ok) continue;
      files.push(new AttachmentBuilder(Buffer.from(await res.arrayBuffer()), { name: att.name || 'file' }));
    } catch {
      // تجاهل الملف لو فشل تحميله
    }
  }

  let content = text;
  if (rep.manager) content += `${content ? '\n' : ''}Manager <@${message.author.id}>`;
  if (!content && !files.length) return null;

  const sent = await message.channel
    .send({
      content: content || undefined,
      files,
      allowedMentions: { parse: [], users: rep.manager ? [message.author.id] : [] },
    })
    .catch((e) => {
      console.error('⚠️ فشل تكرار الرسالة:', e.message);
      return null;
    });

  if (rep.deleteOriginal) await botDelete(message);
  return sent ? sent.id : null;
}

function normalizeRoleReact(v) {
  if (!v) return null;
  if (typeof v === 'string') {
    return { emoji: v, limit: 0, afterEmoji: null, perMember: false, channelId: null, counts: {} };
  }
  return {
    emoji: v.emoji,
    limit: v.limit || 0,
    afterEmoji: v.afterEmoji || null,
    perMember: !!v.perMember,
    channelId: v.channelId || null,
    counts: v.counts || {},
  };
}

// بيرجّع الإيموجي بصيغة صالحة للرياكت، أو null لو مش إيموجي
function resolveEmoji(input, guild) {
  const e = String(input || '').trim();
  if (!e) return null;
  if (/^<a?:\w+:\d+>$/.test(e)) return e; // إيموجي مخصص
  const named = e.match(/^:?(\w{2,32}):?$/); // :fire: بالاسم من إيموجيات السيرفر
  if (named) {
    const found = guild && guild.emojis.cache.find((x) => x.name === named[1]);
    return found ? found.toString() : null;
  }
  // إيموجي عادي (وده بيشمل الأعلام والأرقام 1️⃣ والبشرة)
  return /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20E3]/u.test(e) ? e : null;
}

function describeRoleReact(r) {
  let text = r.emoji;
  if (r.limit > 0) {
    text += ` (أول ${r.limit} رسالة${r.perMember ? ' لكل عضو' : ''}`;
    text += r.afterEmoji ? ` ثم ${r.afterEmoji})` : ' ثم يبطّل)';
  }
  if (r.channelId) text += ` — في <#${r.channelId}> بس`;
  return text;
}

handlers.role_react = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();

  if (sub === 'add') {
    const role = i.options.getRole('role', true);
    const count = i.options.getInteger('count') ?? 0;
    const perMember = i.options.getBoolean('per_member') ?? false;
    const picked = i.options.getChannel('channel');

    const emoji = resolveEmoji(i.options.getString('emoji', true), i.guild);
    if (!emoji) return i.editReply('❌ الإيموجي غير صحيح (اختاره من لوحة الإيموجي، أو اكتب اسم إيموجي من السيرفر).');
    const afterRaw = (i.options.getString('after_emoji') || '').trim();
    const afterEmoji = afterRaw ? resolveEmoji(afterRaw, i.guild) : null;
    if (afterRaw && !afterEmoji) return i.editReply('❌ إيموجي after_emoji غير صحيح.');
    if (afterEmoji && !count) return i.editReply('❌ لازم تحدد count مع after_emoji.');
    if (perMember && !count) return i.editReply('❌ لازم تحدد count مع per_member.');

    d.roleReact[role.id] = { emoji, limit: count, afterEmoji, perMember, channelId: picked ? picked.id : null, counts: {} };
    save();
    return i.editReply({
      content: `✅ <@&${role.id}> ← ${describeRoleReact(normalizeRoleReact(d.roleReact[role.id]))}`,
      allowedMentions: { parse: [] },
    });
  }

  if (sub === 'remove') {
    const role = i.options.getRole('role', true);
    if (!d.roleReact[role.id]) return i.editReply('❌ الرول ده مش متحدد.');
    delete d.roleReact[role.id];
    save();
    return i.editReply({ content: `✅ تم حذف رياكت <@&${role.id}>`, allowedMentions: { parse: [] } });
  }

  if (sub === 'reset') {
    const role = i.options.getRole('role', true);
    const r = normalizeRoleReact(d.roleReact[role.id]);
    if (!r) return i.editReply('❌ الرول ده مش متحدد.');
    r.counts = {};
    d.roleReact[role.id] = r;
    save();
    return i.editReply({ content: `✅ تم تصفير عدّاد <@&${role.id}>`, allowedMentions: { parse: [] } });
  }

  const entries = Object.entries(d.roleReact);
  if (!entries.length) return i.editReply('مفيش رولات محددة لسه.');
  return i.editReply({
    content: entries.map(([id, v]) => `• <@&${id}> ← ${describeRoleReact(normalizeRoleReact(v))}`).join('\n'),
    allowedMentions: { parse: [] },
  });
};

const reactWarned = new Map();
function warnReactFailure(roleId, emoji, err) {
  const key = `${roleId}:${err.code || err.message}`;
  if (Date.now() - (reactWarned.get(key) || 0) < 60000) return; // مرة كل دقيقة بس
  reactWarned.set(key, Date.now());
  const why =
    err.code === 10014
      ? 'الإيموجي مش موجود أو البوت مش شايفه'
      : err.code === 50013 || err.code === 50001
        ? 'البوت ناقصه صلاحية Add Reactions في الروم'
        : err.code === 90001
          ? 'اللي كتب الرسالة حاجب البوت'
          : err.message;
  console.error(`⚠️ تعذر الرياكت ${emoji} (رول ${roleId}): ${why}`);
}

async function applyRoleReacts(message, d) {
  if (!message.member) return;
  let changed = false;
  for (const [roleId, raw] of Object.entries(d.roleReact)) {
    if (!message.member.roles.cache.has(roleId)) continue;
    const r = normalizeRoleReact(raw);
    if (r.channelId && r.channelId !== message.channel.id) continue;

    let emoji = r.emoji;
    if (r.limit > 0) {
      const key = r.perMember ? message.author.id : '_all';
      const n = r.counts[key] || 0;
      if (n < r.limit) {
        r.counts[key] = n + 1;
        changed = true;
      } else {
        emoji = r.afterEmoji; // null = يبطّل رياكت
      }
      d.roleReact[roleId] = r;
    }
    if (emoji) message.react(emoji).catch((e) => warnReactFailure(roleId, emoji, e));
  }
  if (changed) save();
}

// ======================= رول أيدي الروم (الكابتن يديها لحد من تيمه، أقصى 2) =======================
const ROOMROLE_MAX = 2;

handlers.roomrole = async (i) => {
  const d = guildData(i.guild.id);
  d.roomRole ??= { roleId: null, teams: {} };
  const rr = d.roomRole;
  const sub = i.options.getSubcommand();

  if (sub === 'setup') {
    if (!i.memberPermissions || !i.memberPermissions.has(P.ManageGuild)) return i.editReply('❌ الأمر ده للإدارة بس.');
    const role = i.options.getRole('role', true);
    const me = i.guild.members.me || (await i.guild.members.fetchMe());
    if (role.managed || role.id === i.guild.id) return i.editReply('❌ الرول ده مينفعش يتدي (رول بوت أو @everyone).');
    if (role.position >= me.roles.highest.position) return i.editReply('❌ الرول ده أعلى من رول البوت. ارفع رول البوت فوقه الأول.');
    const ch = i.options.getChannel('channel', true);
    const staff = i.options.getRole('staff_role');
    rr.roleId = role.id;
    rr.channelId = ch.id;
    rr.staffRoleId = staff ? staff.id : null;
    rr.pending ??= {};
    save();
    return i.editReply(`✅ رول الأيدي بقت <@&${role.id}>. طلبات الكباتن هتوصل في <#${ch.id}> والستاف يوافق، وأقصى ${ROOMROLE_MAX} لاعبين لكل تيم.`);
  }

  if (!rr.roleId) return i.editReply('❌ الرول لسه متحددتش. الإدارة تستخدم `/roomrole setup`.');

  // تنظيف: اللي اتسحبت منه الرول يدويًا يتشال من العدّ
  for (const [k, ids] of Object.entries(rr.teams)) {
    const keep = [];
    for (const id of ids) {
      const m = await i.guild.members.fetch(id).catch(() => null);
      if (m && m.roles.cache.has(rr.roleId)) keep.push(id);
    }
    rr.teams[k] = keep;
  }

  if (sub === 'list') {
    const rows = Object.entries(rr.teams).filter(([, ids]) => ids.length);
    save();
    if (!rows.length) return i.editReply('مفيش حد معاه الرول دلوقتي.');
    const nameOf = (key) => {
      const t = d.slots.find((x) => x && normTeam(x.team) === key);
      return t ? t.team : key;
    };
    return i.editReply({ content: rows.map(([k, ids]) => `• **${nameOf(k)}** — ${ids.map((x) => `<@${x}>`).join('، ')}`).join('\n').slice(0, 1900), allowedMentions: { parse: [] } });
  }

  const slot = d.slots.find((t) => t && t.captainId === i.user.id);
  if (!slot) return i.editReply('❌ الأمر ده لكباتن التيمات المسجلة في السلوتات بس.');
  const key = normTeam(slot.team);
  rr.teams[key] ??= [];
  const list = rr.teams[key];
  const target = await i.guild.members.fetch(i.options.getUser('member', true).id).catch(() => null);
  if (!target) return i.editReply('❌ اللاعب ده مش في السيرفر.');

  if (sub === 'remove') {
    if (!list.includes(target.id)) return i.editReply('❌ اللاعب ده مش واخد الرول من تيمك.');
    await target.roles.remove(rr.roleId).catch(() => null);
    rr.teams[key] = list.filter((x) => x !== target.id);
    save();
    return i.editReply({ content: `✅ اتسحبت الرول من <@${target.id}> (تيم ${slot.team}).`, allowedMentions: { users: [target.id] } });
  }

  // give: طلب للستاف
  rr.pending ??= {};
  if (!rr.channelId) return i.editReply('❌ روم الطلبات لسه متحددش. الإدارة تعيد `/roomrole setup`.');
  if (target.user.bot) return i.editReply('❌ مينفعش تدي الرول لبوت.');
  if (list.includes(target.id)) return i.editReply('ℹ️ اللاعب ده معاه الرول بالفعل.');
  if (Object.values(rr.teams).some((ids) => ids.includes(target.id))) return i.editReply('❌ اللاعب ده واخد الرول من تيم تاني.');
  const mine = Object.values(rr.pending).filter((p) => p.key === key);
  if (mine.some((p) => p.targetId === target.id)) return i.editReply('⏳ طلبك لنفس اللاعب لسه مستني الستاف.');
  if (list.length + mine.length >= ROOMROLE_MAX) {
    return i.editReply(`❌ تيمك وصل للحد الأقصى (${ROOMROLE_MAX}) بين اللي معاهم الرول والطلبات المعلقة. استخدم \`/roomrole remove\` لسحب واحد الأول.`);
  }
  const ch = await i.guild.channels.fetch(rr.channelId).catch(() => null);
  if (!ch || !ch.isTextBased()) return i.editReply('❌ روم الطلبات مش موجود. الإدارة تعيد `/roomrole setup`.');
  const embed = new EmbedBuilder()
    .setColor(0xe67e22)
    .setTitle('🔑 طلب رول أيدي الروم')
    .addFields(
      { name: 'التيم', value: slot.team, inline: true },
      { name: 'الكابتن', value: `<@${i.user.id}>`, inline: true },
      { name: 'اللاعب المطلوب', value: `<@${target.id}>`, inline: true },
      { name: 'الحالة', value: '🟠 في انتظار الستاف' }
    )
    .setTimestamp();
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('roomrole:ok').setLabel('موافقة').setEmoji('✅').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('roomrole:no').setLabel('رفض').setEmoji('❌').setStyle(ButtonStyle.Danger)
  );
  const sent = await ch.send({
    content: rr.staffRoleId ? `<@&${rr.staffRoleId}>` : undefined,
    embeds: [embed],
    components: [row],
    allowedMentions: rr.staffRoleId ? { roles: [rr.staffRoleId] } : { parse: [] },
  });
  rr.pending[sent.id] = { key, team: slot.team, captainId: i.user.id, targetId: target.id };
  save();
  return i.editReply({ content: `📨 طلبك للاعب <@${target.id}> وصل للستاف. هتتبلغ لما يردوا.`, allowedMentions: { parse: [] } });
};

async function handleRoomRoleButton(i) {
  const d = guildData(i.guild.id);
  const rr = d.roomRole;
  const isStaff =
    (i.memberPermissions && i.memberPermissions.has(P.ManageMessages)) ||
    (rr && rr.staffRoleId && i.member && i.member.roles.cache.has(rr.staffRoleId));
  if (!isStaff) return i.reply({ content: '❌ الزر ده للستاف بس.', flags: MessageFlags.Ephemeral });
  const req = rr && rr.pending && rr.pending[i.message.id];
  if (!req) return i.reply({ content: '⌛ الطلب ده اتعالج قبل كده.', flags: MessageFlags.Ephemeral });
  const ok = i.customId === 'roomrole:ok';
  let status;
  let target = null;
  if (ok) {
    rr.teams[req.key] ??= [];
    const list = rr.teams[req.key];
    target = await i.guild.members.fetch(req.targetId).catch(() => null);
    if (!target) status = '⚠️ اللاعب مبقاش في السيرفر.';
    else if (list.length >= ROOMROLE_MAX) status = `⚠️ التيم وصل للحد الأقصى (${ROOMROLE_MAX}).`;
    else if (Object.values(rr.teams).some((ids) => ids.includes(req.targetId))) status = '⚠️ اللاعب واخد الرول من تيم تاني.';
    else {
      try {
        await target.roles.add(rr.roleId);
        list.push(req.targetId);
        status = `✅ اتوافق عليه بواسطة <@${i.user.id}>`;
      } catch (err) {
        status = '⚠️ البوت مقدرش يدي الرول (رتبته أقل من الرول؟).';
        target = null;
      }
    }
  } else {
    status = `❌ اترفض بواسطة <@${i.user.id}>`;
  }
  const old = i.message.embeds[0];
  const e = EmbedBuilder.from(old).setColor(ok && status.startsWith('✅') ? 0x2ecc71 : 0x95a5a6);
  e.setFields((old.fields || []).map((f) => (f.name === 'الحالة' ? { name: 'الحالة', value: status, inline: f.inline } : f)));
  await i.update({ embeds: [e], components: [] });
  delete rr.pending[i.message.id];
  save();
  if (target) {
    await i.channel
      .send({ content: `🔑 <@${req.targetId}> خد رول استلام الأيدي لتيم **${req.team}** (${rr.teams[req.key].length}/${ROOMROLE_MAX}) بطلب من <@${req.captainId}>.`, allowedMentions: { users: [req.targetId, req.captainId] } })
      .catch(() => null);
  } else {
    const u = await client.users.fetch(req.captainId).catch(() => null);
    if (u) await u.send(`طلب رول الأيدي للاعب في سيرفر ${i.guild.name}: ${status.replace(/<@\d+>/g, 'الستاف')}`).catch(() => null);
  }
}

// ======================= autoreact =======================
handlers.autoreact = async (i) => {
  const d = guildData(i.guild.id);
  d.autoreact ??= {};
  const sub = i.options.getSubcommand();
  if (sub === 'list') {
    const rows = Object.entries(d.autoreact);
    if (!rows.length) return i.editReply('مفيش رومات.');
    return i.editReply(rows.map(([id, em]) => `• <#${id}> ${em.join(' ')}`).join('\n').slice(0, 1900));
  }
  const ch = i.options.getChannel('channel', true);
  if (sub === 'remove') {
    delete d.autoreact[ch.id];
    save();
    return i.editReply('✅ اتشال.');
  }
  const em = i.options.getString('emoji', true).split(/\s+/).filter(Boolean).slice(0, 5);
  d.autoreact[ch.id] = em;
  save();
  return i.editReply(`✅ كل رسالة في <#${ch.id}> هتاخد ${em.join(' ')}`);
};

client.on(Events.MessageCreate, async (message) => {
  try {
    if (!message.guild || message.author.bot) return;
    const em = guildData(message.guild.id).autoreact && guildData(message.guild.id).autoreact[message.channel.id];
    if (em) for (const e of em) await message.react(e).catch(() => null);
  } catch (err) {
    console.error('⚠️ autoreact:', err.message);
  }
});

const reportCooldown = new Map();
const REPORT_COLORS = { new: 0xe67e22, ok: 0x2ecc71, no: 0x95a5a6 };

handlers.report = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();

  if (sub === 'setup') {
    if (!i.memberPermissions || !i.memberPermissions.has(P.ManageGuild)) return i.editReply('❌ الأمر ده للإدارة بس.');
    const ch = i.options.getChannel('channel', true);
    const role = i.options.getRole('staff_role');
    d.report = { channelId: ch.id, staffRoleId: role ? role.id : null, counter: (d.report && d.report.counter) || 0, items: (d.report && d.report.items) || {} };
    save();
    return i.editReply(`✅ التبليغات هتوصل في <#${ch.id}>${role ? ` والرد عليها لرول <@&${role.id}> ولأي حد معاه إدارة الرسائل` : ' والرد عليها لأي حد معاه إدارة الرسائل'}.`);
  }

  if (!d.report || !d.report.channelId) return i.editReply('❌ نظام التبليغات لسه متفعلش. الإدارة تستخدم `/report setup`.');
  const last = reportCooldown.get(i.user.id) || 0;
  if (Date.now() - last < 30000) return i.editReply('⏳ استنى شوية قبل التبليغ التالي.');
  const ch = await i.guild.channels.fetch(d.report.channelId).catch(() => null);
  if (!ch || !ch.isTextBased()) return i.editReply('❌ روم التبليغات مش موجود. الإدارة تعيد `/report setup`.');

  const player = i.options.getString('player', true);
  const reason = i.options.getString('reason', true);
  const match = i.options.getString('match');
  const att = i.options.getAttachment('image');
  if (att && (!att.contentType || !att.contentType.startsWith('image/'))) return i.editReply('❌ الدليل لازم يكون صورة.');

  d.report.counter = (d.report.counter || 0) + 1;
  const num = d.report.counter;
  const embed = new EmbedBuilder()
    .setColor(REPORT_COLORS.new)
    .setTitle(`🚨 تبليغ #${num}`)
    .addFields(
      { name: 'اللاعب المُبلَّغ عنه', value: player, inline: true },
      { name: 'المُبلِّغ', value: `<@${i.user.id}>`, inline: true },
      { name: 'السبب', value: reason },
      { name: 'الحالة', value: '🟠 في الانتظار' }
    )
    .setTimestamp();
  if (match) embed.addFields({ name: 'الماتش', value: match, inline: true });
  if (att) embed.setImage(att.url);
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('report:ok').setLabel('تم الاستلام').setEmoji('✅').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('report:no').setLabel('مرفوض').setEmoji('❌').setStyle(ButtonStyle.Secondary)
  );
  const sent = await ch.send({
    content: d.report.staffRoleId ? `<@&${d.report.staffRoleId}>` : undefined,
    embeds: [embed],
    components: [row],
    allowedMentions: d.report.staffRoleId ? { roles: [d.report.staffRoleId] } : { parse: [] },
  });
  d.report.items ??= {};
  d.report.items[sent.id] = { num, reporterId: i.user.id };
  save();
  reportCooldown.set(i.user.id, Date.now());
  return i.editReply(`✅ تبليغك رقم #${num} وصل للستاف. هيتم الرد عليك في الخاص لو الخاص مفتوح.`);
};

handlers.dispute = async (i) => {
  const d = guildData(i.guild.id);
  if (!d.report || !d.report.channelId) return i.editReply('❌ نظام التبليغات لسه متفعلش. الإدارة تستخدم `/report setup`.');
  const last = reportCooldown.get(i.user.id) || 0;
  if (Date.now() - last < 30000) return i.editReply('⏳ استنى شوية قبل الاعتراض التالي.');
  const ch = await i.guild.channels.fetch(d.report.channelId).catch(() => null);
  if (!ch || !ch.isTextBased()) return i.editReply('❌ روم التبليغات مش موجود. الإدارة تعيد `/report setup`.');
  const team = i.options.getString('team', true);
  const issue = i.options.getString('issue', true);
  const match = i.options.getString('match');
  const att = i.options.getAttachment('image');
  if (att && (!att.contentType || !att.contentType.startsWith('image/'))) return i.editReply('❌ الإثبات لازم يكون صورة.');
  d.report.counter = (d.report.counter || 0) + 1;
  const num = d.report.counter;
  const embed = new EmbedBuilder()
    .setColor(REPORT_COLORS.new)
    .setTitle(`⚖️ اعتراض #${num}`)
    .addFields(
      { name: 'التيم', value: team, inline: true },
      { name: 'صاحب الاعتراض', value: `<@${i.user.id}>`, inline: true },
      { name: 'المشكلة', value: issue },
      { name: 'الحالة', value: '🟠 في الانتظار' }
    )
    .setFooter({ text: 'مراجعة يدوية: مفيش نقاط بتتغير أوتوماتيك' })
    .setTimestamp();
  if (match) embed.addFields({ name: 'الماتش', value: match, inline: true });
  if (att) embed.setImage(att.url);
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('report:ok').setLabel('تم الاستلام').setEmoji('✅').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('report:no').setLabel('مرفوض').setEmoji('❌').setStyle(ButtonStyle.Secondary)
  );
  const sent = await ch.send({
    content: d.report.staffRoleId ? `<@&${d.report.staffRoleId}>` : undefined,
    embeds: [embed],
    components: [row],
    allowedMentions: d.report.staffRoleId ? { roles: [d.report.staffRoleId] } : { parse: [] },
  });
  d.report.items ??= {};
  d.report.items[sent.id] = { num, reporterId: i.user.id };
  save();
  reportCooldown.set(i.user.id, Date.now());
  return i.editReply(`✅ اعتراضك رقم #${num} وصل للستاف وهيتراجع يدوي.`);
};

handlers.tiktok = async (i) => {
  const link = i.options.getString('link', true).trim();
  let u;
  try {
    u = new URL(link);
  } catch {
    return i.editReply('❌ الرابط غير صحيح.');
  }
  if (!/(^|\.)tiktok\.com$/i.test(u.hostname)) return i.editReply('❌ لازم يكون رابط تيك توك.');
  const picked = i.options.getChannel('channel');
  const ch = picked ? await i.guild.channels.fetch(picked.id).catch(() => null) : i.channel;
  if (!ch || !ch.isTextBased()) return i.editReply('❌ تعذر الوصول للروم.');
  const creator = i.options.getString('creator');
  const role = i.options.getRole('mention_role');
  const noMention = i.options.getBoolean('no_mention');
  const mention = noMention ? '' : role ? `<@&${role.id}> ` : '@here ';
  const text = i.options.getString('message') || `فيديو جديد${creator ? ` نزل من ${creator}` : ''}، اعمل فولو ولايك يا قلب أخوك:`;
  await ch.send({
    content: `${mention}${text}\n${link}`,
    allowedMentions: noMention ? { parse: [] } : role ? { roles: [role.id] } : { parse: ['everyone'] },
  });
  return i.editReply(`✅ اتنشر في <#${ch.id}>.`);
};

// ======================= roster / myteam / checkin / noshow / history =======================
function captainTeam(d, userId) {
  for (let idx = 0; idx < d.slots.length; idx++) {
    const t = d.slots[idx];
    if (t && t.captainId === userId) return { entry: t, slot: idx + 1, waiting: false };
  }
  const w = d.waitlist.findIndex((t) => t && t.captainId === userId);
  if (w >= 0) return { entry: d.waitlist[w], slot: null, waiting: true, pos: w + 1 };
  return null;
}

handlers.roster = async (i) => {
  const d = guildData(i.guild.id);
  d.rosters ??= {};
  const sub = i.options.getSubcommand();
  const isStaff = !!(i.memberPermissions && i.memberPermissions.has(P.ManageMessages));
  if (sub === 'set') {
    const mine = captainTeam(d, i.user.id);
    if (!mine) return i.editReply('❌ مفيش تيم متسجل باسمك ككابتن.');
    const players = i.options.getString('players', true).split(/[,\n،]+/).map((x) => x.trim()).filter(Boolean).slice(0, 6);
    if (!players.length) return i.editReply('❌ اكتب لاعب واحد على الأقل.');
    d.rosters[normTeam(mine.entry.team)] = { team: mine.entry.team, players, by: i.user.id, at: Date.now() };
    save();
    return i.editReply(`✅ اتسجل ${players.length} لاعب لتيم **${mine.entry.team}**:\n${players.map((p, n) => `${n + 1}. ${p}`).join('\n')}`);
  }
  const wanted = i.options.getString('team');
  let key;
  if (wanted) {
    if (!isStaff) return i.editReply('❌ عرض تيم تاني للستاف بس.');
    key = normTeam(wanted);
  } else {
    const mine = captainTeam(d, i.user.id);
    if (!mine) return i.editReply('❌ مفيش تيم متسجل باسمك ككابتن.');
    key = normTeam(mine.entry.team);
  }
  const r = d.rosters[key];
  if (!r) return i.editReply('❌ مفيش لاعبين متسجلين للتيم ده.');
  return i.editReply({ content: `📋 **${r.team}**\n${r.players.map((p, n) => `${n + 1}. ${p}`).join('\n')}`, allowedMentions: { parse: [] } });
};

handlers.myteam = async (i) => {
  const d = guildData(i.guild.id);
  const mine = captainTeam(d, i.user.id);
  if (!mine) return i.editReply('❌ مفيش تيم متسجل باسمك ككابتن.');
  const key = normTeam(mine.entry.team);
  const sc = d.scrimScoring;
  let matches = 0, wins = 0, kills = 0, points = 0;
  for (const m of Object.values(d.scrimResults.matches)) {
    for (const r of m.rows) {
      if (normTeam(r.team) !== key) continue;
      matches++;
      if (r.rank === 1) wins++;
      if (rowCounts(r)) {
        kills += r.kills;
        points += (sc.placement[r.rank - 1] || 0) + r.kills * sc.kill;
      }
    }
  }
  const lines = [`🎮 **${mine.entry.team}**`, mine.waiting ? `⏳ في قايمة الانتظار: رقم ${mine.pos}` : `🎟️ السلوت: ${mine.slot}`];
  lines.push(matches ? `📊 ماتشات: ${matches} · فوز: ${wins} · كيلز: ${kills} · نقاط: ${points}` : '📊 مفيش نتايج متسجلة لسه.');
  return i.editReply({ content: lines.join('\n'), allowedMentions: { parse: [] } });
};

function checkinEmbed(d) {
  const c = d.checkin;
  const names = Object.values(c.teams).map((t) => t.team);
  return new EmbedBuilder()
    .setColor(0x2ecc71)
    .setTitle('✅ تأكيد حضور الاسكريم')
    .setDescription(`الكباتن يدوسوا الزرار قبل <t:${Math.floor(c.deadline / 1000)}:t> (<t:${Math.floor(c.deadline / 1000)}:R>)\n\n**أكدوا (${names.length}):**\n${names.join('\n') || 'لسه حد'}`.slice(0, 3900));
}

handlers.checkin = async (i) => {
  const d = guildData(i.guild.id);
  if (i.options.getSubcommand() === 'status') {
    if (!d.checkin) return i.editReply('❌ مفيش تأكيد حضور شغال.');
    const done = new Set(Object.keys(d.checkin.teams));
    const missing = d.slots.filter((t) => t && !done.has(normTeam(t.team))).map((t) => t.team);
    return i.editReply({ content: `✅ أكدوا: ${done.size}\n❌ لسه (${missing.length}): ${missing.join(', ') || 'محدش'}`.slice(0, 1900), allowedMentions: { parse: [] } });
  }
  const minutes = i.options.getInteger('minutes') ?? 30;
  const picked = i.options.getChannel('channel');
  const ch = picked ? await i.guild.channels.fetch(picked.id).catch(() => null) : i.channel;
  if (!ch || !ch.isTextBased()) return i.editReply('❌ تعذر الوصول للروم.');
  d.checkin = { teams: {}, deadline: Date.now() + minutes * 60000, channelId: ch.id, messageId: null };
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('checkin:ok').setLabel('تأكيد الحضور').setEmoji('✅').setStyle(ButtonStyle.Success)
  );
  const sent = await ch.send({ embeds: [checkinEmbed(d)], components: [row], allowedMentions: { parse: [] } });
  d.checkin.messageId = sent.id;
  save();
  return i.editReply(`✅ اتبعت تأكيد الحضور في <#${ch.id}> لمدة ${minutes} دقيقة. شوف اللي لسه بـ /checkin status`);
};

async function handleCheckinButton(i) {
  const d = guildData(i.guild.id);
  const c = d.checkin;
  if (!c || i.message.id !== c.messageId) return i.reply({ content: '❌ التأكيد ده انتهى.', flags: MessageFlags.Ephemeral });
  if (Date.now() > c.deadline) return i.reply({ content: '⏰ الوقت خلص.', flags: MessageFlags.Ephemeral });
  const mine = captainTeam(d, i.user.id);
  if (!mine || mine.waiting) return i.reply({ content: '❌ مفيش تيم في السلوتات باسمك ككابتن.', flags: MessageFlags.Ephemeral });
  c.teams[normTeam(mine.entry.team)] = { team: mine.entry.team, by: i.user.id };
  save();
  await i.update({ embeds: [checkinEmbed(d)], allowedMentions: { parse: [] } });
}

async function checkCheckins() {
  for (const gid of client.guilds.cache.keys()) {
    try {
      const d = guildData(gid);
      const c = d.checkin;
      if (!c || !c.channelId) continue;
      const left = c.deadline - Date.now();
      const stage = left <= 0 ? 'end' : left <= 5 * 60000 ? 'soon' : null;
      if (!stage || c['pinged_' + stage]) continue;
      if (stage === 'end' && left < -10 * 60000) { c.pinged_end = true; save(); continue; }
      c['pinged_' + stage] = true;
      save();
      const done = new Set(Object.keys(c.teams));
      const missing = d.slots.filter((t) => t && !done.has(normTeam(t.team)));
      if (!missing.length) continue;
      const ch = await client.channels.fetch(c.channelId).catch(() => null);
      if (!ch || !ch.isTextBased()) continue;
      const ids = [...new Set(missing.map((t) => t.captainId).filter(Boolean))];
      const text = (stage === 'soon' ? '⏰ فاضل 5 دقايق على قفل تأكيد الحضور!' : '🔒 تأكيد الحضور خلص.') +
        `\nلسه مأكدوش (${missing.length}): ` + missing.map((t) => t.team + (t.captainId ? ` <@${t.captainId}>` : '')).join(' · ');
      await ch.send({ content: text.slice(0, 1900), allowedMentions: { users: ids } });
    } catch (e) {
      console.error('⚠️ checkin ping:', e.message);
    }
  }
}

handlers.noshow = async (i) => {
  const d = guildData(i.guild.id);
  d.absences ??= {};
  const team = i.options.getString('team', true).trim();
  const key = normTeam(team);
  if (i.options.getSubcommand() === 'reset') {
    delete d.absences[key];
    save();
    return i.editReply(`✅ اتصفرت غيابات **${team}**.`);
  }
  const e = (d.absences[key] ??= { count: 0, team });
  e.count++;
  e.last = Date.now();
  save();
  const warn = e.count >= 2 ? '\n🚫 وصل لحد الغياب. استخدم /scrimblacklist عشان تحطه في البلاك ليست.' : '';
  return i.editReply({ content: `📝 غياب **${team}**: ${e.count}/2${warn}`, allowedMentions: { parse: [] } });
};

handlers.history = async (i) => {
  const d = guildData(i.guild.id);
  const entries = Object.entries(d.scrimResults.matches).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, 15);
  if (!entries.length) return i.editReply('❌ مفيش ماتشات متسجلة.');
  const lines = entries.map(([num, m]) => {
    const top = [...m.rows].sort((a, b) => a.rank - b.rank).slice(0, 3).map((r) => `${r.rank}. ${r.team}`).join(' · ');
    return `**ماتش ${num}** <t:${Math.floor((m.at || Date.now()) / 1000)}:d> — ${top}`;
  });
  return i.editReply({ content: lines.join('\n').slice(0, 1900), allowedMentions: { parse: [] } });
};

async function handleReportButton(i) {
  const d = guildData(i.guild.id);
  const cfg = d.report;
  const isStaff =
    (i.memberPermissions && i.memberPermissions.has(P.ManageMessages)) ||
    (cfg && cfg.staffRoleId && i.member && i.member.roles.cache.has(cfg.staffRoleId));
  if (!isStaff) return i.reply({ content: '❌ الزر ده للستاف بس.', flags: MessageFlags.Ephemeral });
  const ok = i.customId === 'report:ok';
  const item = cfg && cfg.items && cfg.items[i.message.id];
  const old = i.message.embeds[0];
  const e = EmbedBuilder.from(old).setColor(ok ? REPORT_COLORS.ok : REPORT_COLORS.no);
  const fields = (old.fields || []).map((f) => (f.name === 'الحالة' ? { name: 'الحالة', value: `${ok ? '✅ تم الاستلام' : '❌ مرفوض'} بواسطة <@${i.user.id}>`, inline: f.inline } : f));
  e.setFields(fields);
  await i.update({ embeds: [e], components: [] });
  if (item) {
    const u = await client.users.fetch(item.reporterId).catch(() => null);
    if (u) await u.send(ok ? `✅ تبليغك رقم #${item.num} في سيرفر ${i.guild.name} اتستلم والستاف هيتعامل معاه. شكرًا.` : `❌ تبليغك رقم #${item.num} في سيرفر ${i.guild.name} اتقفل من الستاف لعدم كفاية الدليل أو المخالفة.`).catch(() => null);
    delete cfg.items[i.message.id];
    save();
  }
}

handlers.feedback = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();

  if (sub === 'set') {
    const ch = i.options.getChannel('channel', true);
    const wh = await ch.createWebhook({ name: `${CONFIG.ORG_NAME} Feedback` });
    d.feedback = { channelId: ch.id, webhookId: wh.id, token: wh.token };
    save();
    webhookClients.clear();
    return i.editReply(`✅ تم تفعيل الفيدباك في <#${ch.id}>`);
  }

  if (sub === 'banner') {
    const att = i.options.getAttachment('image');
    const colorInput = i.options.getString('color');
    if (!att && !colorInput) return i.editReply('❌ حدد صورة أو لون على الأقل.');

    let color = null;
    if (colorInput) {
      color = parseColor(colorInput);
      if (color === null) {
        return i.editReply(
          '❌ اللون غير صحيح. اكتب كود مثل #ff0000 أو اسم: أحمر، أخضر، أزرق، أسود، أبيض، ذهبي، بنفسجي، برتقالي، وردي، غامق.'
        );
      }
    }

    const notes = [];
    if (att) {
      if (!att.contentType || !att.contentType.startsWith('image/')) {
        return i.editReply('❌ لازم تبعت صورة.');
      }
      fs.writeFileSync(BANNER_FILE, await downloadImage(att.url));
      notes.push('الصورة');
    }
    if (color !== null) {
      d.bannerColor = color;
      save();
      notes.push('اللون');
    }
    return i.editReply(`✅ تم تغيير ${notes.join(' و')}.`);
  }

  if (!d.feedback) return i.editReply('❌ نظام الفيدباك مش مفعّل.');
  const wh = await client.fetchWebhook(d.feedback.webhookId, d.feedback.token).catch(() => null);
  if (wh) await wh.delete().catch(() => null);
  d.feedback = null;
  save();
  webhookClients.clear();
  return i.editReply('✅ تم إلغاء نظام الفيدباك.');
};

// البانر بيتحفظ على الموبايل (لينكات ديسكورد بتنتهي)
function removeWelcomeBannerFile(w) {
  if (w && w.banner) fs.rmSync(path.join(DATA_DIR, w.banner), { force: true });
}

handlers.welcome = async (i) => {
  const d = guildData(i.guild.id);
  const sub = i.options.getSubcommand();

  if (sub === 'set') {
    const ch = i.options.getChannel('channel', true);
    const message = (
      i.options.getString('message') || 'أهلاً بيك {user} في {server} 🎉\nانت العضو رقم {count}'
    ).replace(/\\n/g, '\n');

    // البانر: صورة مرفوعة، أو رابط، أو نسيب القديم زي ما هو
    let banner = d.welcome ? d.welcome.banner || null : null;
    const att = i.options.getAttachment('banner');
    const url = (i.options.getString('banner_url') || '').trim();
    if (i.options.getBoolean('remove_banner')) {
      removeWelcomeBannerFile(d.welcome);
      banner = null;
    }
    let buf = null;
    if (att) {
      if (!att.contentType || !att.contentType.startsWith('image/')) return i.editReply('❌ البانر لازم يكون صورة.');
      buf = await downloadImage(att.url);
    } else if (url) {
      if (!isValidUrl(url)) return i.editReply('❌ رابط البانر غير صحيح.');
      try {
        buf = await downloadImage(url);
      } catch (e) {
        return i.editReply(`❌ تعذر تحميل البانر من الرابط (${e.message}).`);
      }
    }
    if (buf) {
      const name = `welcome_${i.guild.id}.${detectImageExt(buf)}`;
      if (banner && banner !== name) fs.rmSync(path.join(DATA_DIR, banner), { force: true });
      fs.writeFileSync(path.join(DATA_DIR, name), buf);
      banner = name;
    }

    const cardOpt = i.options.getBoolean('card');
    const card = cardOpt === null ? !!(d.welcome && d.welcome.card) : cardOpt;
    d.welcome = { channelId: ch.id, message, banner, card };
    save();
    return i.editReply(`✅ تم تفعيل الترحيب في <#${ch.id}>${card ? ' مع كارت ترحيب 🎴 (لكل عضو بصورته واسمه ورقمه)' : banner ? ' مع بانر 🖼️' : ''}`);
  }

  if (sub === 'test') {
    try {
      const av = await downloadImage(i.user.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true }));
      const png = await makeWelcomeCard({ avatarBuf: av, name: i.user.username, count: i.guild.memberCount });
      return i.editReply({ content: '🎴 معاينة الكارت:', files: [new AttachmentBuilder(png, { name: 'welcome.png' })] });
    } catch (e) {
      return i.editReply('❌ الكارت محتاج مكتبة jimp: `npm i jimp` (' + String(e.message).slice(0, 100) + ')');
    }
  }

  removeWelcomeBannerFile(d.welcome);
  d.welcome = null;
  save();
  return i.editReply('✅ تم إلغاء رسائل الترحيب.');
};

// ======================= الأحداث =======================
const EPHEMERAL = new Set(['servericon', 'botavatar', 'roster', 'myteam', 'checkin', 'noshow', 'history', 'tiktok', 'dispute', 'slotlock', 'slotcount', 'autoreact', 'report', 'afkcheck', 'schedule', 'confirm', 'embed', 'roomalert', 'giveaway', 'antiraid', 'botrole', 'autorole', 'servers', 'wwcdemoji', 'wwcd', 'scrimremind', 'automod', 'calc', 'help', 'backup', 'restore', 'inrole', 'scrim', 'mapbanner', 'autophoto', 'autoreply', 'role_react', 'feedback', 'welcome', 'repeat', 'purge', 'warnings', 'slotsetup', 'voicecheck', 'join']);

client.once(Events.ClientReady, async (c) => {
  console.log(`🚀 البوت شغال الآن باسم: ${c.user.tag}`);
  for (const gid of client.guilds.cache.keys()) for (const mid of Object.keys(guildData(gid).giveaways)) scheduleGiveaway(gid, mid);
  await ensureFeedbackBanner();
  await registerCommands();
  const backgroundTick = () => {
    checkTempRoles();
    checkScheduled();
    checkBlacklist();
    checkScrimReminders();
    checkCheckins();
  };
  backgroundTick();
  setInterval(backgroundTick, 10 * 1000);
  try {
    startDashboard();
  } catch (e) {
    console.error('❌ لوحة التحكم:', e.message);
  }
  // الدخول التلقائي للروم الصوتي الثابت
  for (const guild of client.guilds.cache.values()) ensureAutoJoin(guild);
});

// لو الاتصال بDiscord اتقطع ورجع (ريستارت للشارد): نرجع ندخل الروم الثابت
client.on(Events.ShardResume, () => {
  for (const guild of client.guilds.cache.values()) ensureAutoJoin(guild);
});

// لو البوت اتفصل أو اتنقل من الروم الصوتي الثابت وهو مش بيشغّل موسيقى في روم تاني: يرجع تلقائي
client.on(Events.VoiceStateUpdate, (oldState, newState) => {
  try {
    if (!voice) return;
    if (!client.user || newState.id !== client.user.id) return;
    if (!homeVoiceId(newState.guild.id) || newState.channelId === homeVoiceId(newState.guild.id)) return;
    const st = musicState(newState.guild.id);
    if (musicBusy(st) && newState.channelId) return; // بيشغّل أغاني في روم تاني
    ensureAutoJoin(newState.guild);
  } catch (e) {
    console.error('⚠️ خطأ في VoiceStateUpdate:', e.message);
  }
});

// لما البوت يدخل سيرفر جديد: نسجّل له الأوامر على طول
client.on(Events.GuildCreate, async (guild) => {
  const rest = new REST({ version: '10' }).setToken(CONFIG.TOKEN);
  if (await registerGuildCommands(rest, guild.id)) console.log(`✅ تم تسجيل الأوامر في السيرفر الجديد: ${guild.name}`);
});

client.on(Events.InteractionCreate, async (i) => {
  if (i.guild && typeof i.isButton === 'function' && i.isButton()) return handleButton(i);
  if (typeof i.isAutocomplete === 'function' && i.isAutocomplete()) {
    if (i.commandName === 'wwcd') return wwcdAutocomplete(i);
    return i.respond([]).catch(() => null);
  }
  if (!i.isChatInputCommand() || !i.guild) return;
  const handler = handlers[i.commandName];
  if (!handler) return;
  if (!PUBLIC_COMMANDS.has(i.commandName) && !(i.memberPermissions && i.memberPermissions.has(P.Administrator))) {
    return i.reply({ content: '❌ الأمر ده للأدمن بس.', flags: MessageFlags.Ephemeral }).catch(() => null);
  }

  try {
    await i.deferReply(EPHEMERAL.has(i.commandName) ? { flags: MessageFlags.Ephemeral } : {});
    await handler(i);
  } catch (err) {
    console.error(`❌ خطأ في الأمر /${i.commandName}:`, err);
    const msg =
      err.code === 50013
        ? '❌ البوت ناقصه صلاحية، أو رتبته أقل من اللي بتتعامل معاه.'
        : `❌ حصل خطأ أثناء تنفيذ الأمر.\n\`${String(err.code ?? '')} ${String(err.message || err).slice(0, 200)}\``;
    if (i.deferred || i.replied) await i.editReply(msg).catch(() => null);
    else await i.reply({ content: msg, flags: MessageFlags.Ephemeral }).catch(() => null);
  }
});

const PUBG_MARKS_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAUgAAAAjCAYAAAD2UJMeAAAcFElEQVR42u1daZiUxbV+T0/PMAswMAgKgguKYjSKimDQuC9xJVFvYhaNRpPrjSYar/q4ZDHxJiau2Y0aYsxVMS4kikuMKEI0KmpciAubIMiirLMPMz395ke/5RzLr3tmkGF7up6nn5756vvqqzpV55z3LFUNFEuxFMsWX0gaSdsSxrE5tLlFE6xYiqUoFDe5saRJpoqzWizFkp/ZU1sS029g2m1PsvfmKkBJlmyMvtr6IL6ZcUNO9oZ8X7FsGgxenPPuCxQANfoMA7A7gPkAlgJYYmaLNxf6bsz+WSemqwFg+PadDHDXzLLdNH8/dK3Q80ltmRkDwbpCODeO8N5898fjs6ivdP2n+w7jYJ73JhM+z7iT3ptE96S6LYi5U4E+4W+N+wAAxwCYYmZPrivjJD0XX0v4fwCASgD1AGr9nG9KAoZkOYAqfXoDyAJIA2gHcDiAXgCeBLASwCAA88xs9eayHoqli4Ky2MctG/14k4rk1iT/QLKWufInV2edmYuhzt/j/k/pU0Kyj95lDoWBZCXJ3iQrvILaVObZ94NkNcm+bgxl6n8pyckkJ5Gs0lhPIHkQyR2L/r3kks6nXUn2AfBFae2lAP5gZrNd/RgAXwCwPYA3AVxtZk0R0hsL4H/UdCOAUgAZAMulhV8CMD0fCosmfzCA8wFsT3I1gDYAN5nZm4UQAcntAHwZQErIrAJAmT7tAEoArADwazNb7d73XwDGAVgl5DBU99eqjVq1sVLProzGXgrgZAB7CmlWit71AJ40sylRP8P3LqJ7iej+kJktUtslqhsLYAmA+/ycbAnmj8aZdejsqwAulokIIaKZotUHyKJQH5Lq3DWPErNCXatIDgRQQfJ9APtq/S4C0E4yDWCNmTVLiPYF0GRmazeKGZijxW4AFphZrRPqewFoEa98GsAhAF4AsBOAOWY2meQQAGcB+D2Apd2wyj6EoPNYmZZglcWWJF07H7JKYwUUvS8ev8Vt+mvrDYGGTpI8kWQrO8o3neb9BMkFru4lkr0ijZ4ieT8LlzqS3y6kjV1/fp7w/HX5nnXPXcqulfGRFv43u17OcMgnoJJfkMzkub+J5PcjhBP6e1V07wRXtyPJxa7u2o2JZLqC3rrTVoTO9id5hxtrhmSWZAPJfd0aC33YleQBJMsS+nc0ybtI/oXkwySnqu0DSY4heR7JCt2bJrkVye+Q/AnJM0g+RnIuyRkkn9X37SSPI3k2ydtIDt5YcyHUu7NbJxUk+yswU6L/p5N8heSZJPcjeaqj424kjyLZr7tjWB/j7WobH7df69LXdIG6JdKafSSF+ztp/UUhx4y007VmtlYT5LVPuVBXQGoW1fcB8COSi8zsL7GvQRooK429p9BDu6pLAIzsgn+il97ZLhTpkYOpzRIAAxwRw7ja3X2J8yAaNnQoMwvK5Nu61h69j0KgPyD5HoBbojbXqk8ZIe7j5WR/R/UptRlr4w2OIDXWtJll1tVXFKERiklPAfBL0emfAKYA+JbW4Hx94vJVIb0LALxJssTM2klWArgEwGFCU/Xyz60C8ByAXdT26wCmmlmGZH8AZwAYCOB5AEdqTvrKaugDYCsAcwF8Sm3/ZH3MRVcRubM4KgHsA2C6eGVrACVmtgTAatV/2/HAcjN7geRiAIeSrJUVtgeAXUnO6KxPUiZmZk3qQ7no0QJglUOAaQDtDvmlxS+9ZVGVAGgws+WqDzJlidrtJ3oDwEoza9d9W2k8JULyrbpWqev1AOp0rTeAVgBLRZ+PZ/E4LTSM5Aqnwa/Q9WOEgAI6mhijCX33IjnFaX8mIKqMQ6BlCf6U0Je9SLbo3qw+JPmeTNI4eOGfvUj3tneCAj/rnt1OKKErpZbkke7ZGpLz1cd8CDL0ZbFMHMgkhxBJuCfcd55DSStdO5d4X1lPo0WXZpNyKO8Zkr+VS6Zb6RjRXJeTPITkq0KJk0mOlw9td5JrNeafRPPrLYU1JPeO/IcVsgYatI7Kgp9O9Z9Su1e5Zw7QtUnqA0n+SH3cSmhtsBDaiyRXk9w2aR328JyUqi9V+n8cyZ2j8X+d5DShxtdInuZ4tEY07yOT/DCSO0Z8fCbJC71fluSvSP5R/x9O8nmS9STfIvk90bhGvuJ9tW72FQ0vIPkEyaWar7+T3Jbk+eKlFSQvk/z4I8nZJOeRvInkDiQPFpp/muQ7Gt+OGuMiWbY/JjlA719E8m1ZBP27iyTTndSlE3wGp0izt0va35FHc4b6UNcG4LsAXpNmvhzASD3TW5qiNQYp+t7VIUH/nq0AfBLA7ALjKI/+vxvAI0JiK4UMDMDT7p6lAC4UulgCYEcAv0ZHNPwtANdJYy0FMM1ppipdDz7Dd4SG3lPdRQBGaAylGpf3hfWLECoAfIXkTUKXnsaZDYkWw7tJhkV2kfy04wDsSfJyM5seTO7ONLVQQpWeP1bjmago68tm1qb3naT10QJgWgKKB4Ahmss1UX2L5nk3AFdorc0E8DPVv61nvgDgVpKLAARlebtbW1/WOuwN4AEzu0XoLFhGwdxPCSlR6CnbE8pKtO0rJNdIslo8tkj17fKjfhnArfLhZwG8GObFzFZpvKPM7B8kVwHYGsD84OMFMF7I/Tdaf73lzywleRyAm0Tjm9SfQWpjKwBfAfComb1Ecpz+/66Q+yGal8lCwD8H8C8ACwF8RmtgpGg7FcBJmmOTD/WvAF4GMEv/HwRghtp+UT7rr4j//iw/61iSF5rZkkLr01s1hQRkSp9QGhSYOcrB20kAHleDjBZ/huRa19ZKABPNbJE6cYIjQD6JHhbXp2OHuupSCljcX8CsqYqY6SEzu7MTxm2TwHxafR0A4P+QyykDgKfNbEICYmXCeJ4zsxvcfeMkIC1SIqFUR3MAmY57ipnbkhzdGwCt9FIfFpnZMjHfWFW3KZh3H8lLAdwuBi0JZlES+gEwXIyyDYCHALxqZit8NFvMebzGONUpsjjNa3cXRPugXgqor2i5j9ZNPYB+JNcoQPdXmdRVEgxHab0+qTEHZbytBPU2EoLmXEgt6kuG5CAJkmaSy4MLogdKNYBm/T0OwCvB1aWxnyGAcL+AQT8FoFIAqpXe8zaA/jKb3wUwjmRfM6uTAq/QO4KfOVxbA2A/zc8BZvYayZMlH7YR/eoAnCX/bFA6DwB4TAppAYAJousauaqe0bOzJJAfBfB9AAdKQAaeKRdQeVNzn9HcNwJYrPaWK5B7Dck6KfRRAj1lJFsTgruVWistADKFBGRJJCC3E6MO1f91AK6T/f+haKJbuD6qVwpgAMkl+rvS1dVH93ofS7X8PLFQCMJzt4T3xj7IIGxqhR4+klbiI6dO4AWh11/0+GAsrr494Z1eQKa1sNLOD+pRdixAmqN2Qh7bF6Rl/f2VGygQY3r3qQAuIPknCbZtlYlwtZDK57TgjyX5HUXffU5jmNP+YuhqAM8qotocmahh7LsLyRuA+4WWSpw/Ksz5v3XfIO8HA9AiRd0I4BsAnopRndxEZwA4SD68XaVI6+U6yAL4ZlCsJPtI6GVIvi5F30u+uBFSpKvE6O09hOaDBbE6CDwAjc5vfwyAs4WaSwEcLV64Rj7Ud0leKRQ5VwpgsQTP9uKTNiGwZjNr0dhbtR6HiC/qAMyVaX+ZkxETBU4OBzBa/QvtZ8TvJQBKzWwOyasBfA3AVfL7zhAdzwZwAoAdtM76SDF/TX17T+NLa03tLBT6vHhpqWg1GcA5QrdefsQgp9THOjpDkF4onK7OBeR2j5k9GyYkTxttDuGUSfOEzjVHwrgkAR1RAYrhrk/viPADdG0YyUozayoQSAnvrAJwqgjRV5P1spktT0gdyJIM3x8Jiuh6UqJ2rFjKJBQyzmzxfYufz5e0e4rcE0gQkOwh4RiStPcB8HUtmrc1jlNFk9+a2f0k/6YFfC5y6U3DSJ5vZs/59A3HzLMALI4EI6MEcZLcT8inXuZTvvHWizHvJblATDgHwONad1UArgewQM77pQCuMbMXFaCplxtlrQTJdLcmUgqqnSimHUzyCblZUmr7bq2xnYSMfgdgVlc3NKxjaZDCGAbgDaE+yJ9/OoD3AfxNAvxZAE8IjY+VAKpwgcHdhCCD6R7mKwtglFBgrXi0UTR6Q/eebma/IzlFAnKBkN1yAHcC+JXWxs5CZgZgmdoyzcf7MqMvlrIaIffGSMmO8wDcKzSZBfBNAA9Lho1X336hgN5LmpMMgF3kH75A/LIsgJMEQBTSEIM10KmA9CbcgGhxTgs+lwJaMhu11yzN305ymavrK4K3JLSxhxgkmK83iRHOVf3OmtyX8kQQ10YR58sU1StVn34L4PxOFnA2gRnzRSxjxdIU3ZuN0G1F9HwmQqHhewdFaquTQEUPCckg0L+hMU2Ur2qA3B4LADwoYdZI8nwx4g0AxgB4lORFwR3hhOCCBH9PUvZCtVAptPBnJ7lzVOZqDdTKx90ik/plAH+X4lkuS2gHzX/w9y4D8AMJ9jaNa5KE26tizF1kngU/Zx/N3d/VZrWYMtS/G+ayJ4Sjy4uFhMhiV328UNvDEijHALhceY9t4uVr3XbDtPofrIVGr+Dl33tM5vg03b8MwCtS2jeSPNuht+cEPsoEQBaSfFE0rFL7pjlqFBq9WgqtVbQbIvp+H8BtAOqUZ71cPHaG+GGWhGu10ObRcsXMEFq8Qso9Iz/q9FjJyqwu07UW7xbqjg8yiw9vsxukBYRO2gjPlgM4SSZMcMx3pXzSCYkMgL9IQJ7nUOFxYo6k0pxgmleJEUrELJ2lV5TmCVixAGKNUbQlmN+9xGi+1Lh2vD+zROZKCTrSpkp70LQO6HGIGA4AnnI+4YEArjKzFT4f0cwmSvldKzTxa6HAa8zs7ThnMg/Nwzo7UGinXb6ktjitSAgkq2DhA4752qV4V8tXHnxpqfB3QK9yr9xI8mYAGTNrDa4XM1tK8jTHD1nNaUr3zSZ5nxisVN/NEpLmMgyy61lQpuULXSHfXa2re1MI6xUJnj0A9FYqzyjkUpImuTWfdgHNdrkHQnlQfFchBNYilFcu5fMdCaZx8iNPkB+xQgLpDc3TQxKAq/SOW9CRSrcQwGkALpXJfJMEcVaujmVhtxNyyfov6Lk2/f2qZEJvzVGpTOwfq19NUrB3mFlLAq+XiQZNkRVbMM1nb5conk1IzXlcaQ8fSRJ2KQF3Rc+05Ul3mekSdS1KKfiru3+RtlENIbnQXZ9cIEXo8k7SfP4/X+jftbGDUjlC+WWc0hElc/t774rSLm6PUoRG6Xpa31dFaT4tCX0O9Lyxp1JLXNL7kepHLclRWqi3K8ViUJT2Y26c1SR/4/o8T7ti0FmfXRsX6NlZ0vIbKn1mk992pxSfffT3UJfeFPPiueK7HUleopScmmjN9iV5hLZTnpQv6V3zHVKK0m6eTKk96ajdfnnaybcppFzbICuDq0DrrdTJhFIlxg92qVqlSuvppWdCTvM2If0qXlvRGq9RmpMlaaF8pcJBeJOkHoyOLXdHADjPzK5LSBCP0ZP3zzEBiV2rbVv+YAIKsh/k7p8nTbxE/o4zdX0/ktua2eICycrhvVNlevSThnqyC+sxE5nGjQXujSPT5dH7KyLzvy56/n2HvlcpwnqatGKctN6T0euwXetk9eUNaerhSsM4z8zeD8nADg22aw5qAZxL8jWhmOEAbtP2t0uU5fCRKLdLUalSmgYAPOK2sfYH0Kho7Zky9R4P7ckHeLyZ3UDyUEVa39OcpJBL2fqH0NXJyKXybOuuU+9PKTgwEx2J6RWi+eGa18WK2PYXX0wVchmvtU+Zeb3UzwcCOl0PgZo2KY7e8qcOc8nxKYfCj5Ivjwp23qDAjOfZAfKVN0i49EMusZpK3t5Gvuf3NUf7ywSeptSgfooVzJe/vlnBrSNJvhq2w4r/a5Q5QAniatFnnt5fKn5eambzYxeXMkzei9ZLmwJioazU9WVJayuyiksBrC0Qw8iLmvaPEp2/qwRMjwSfdhrFElDcvXkSxEOydzvJX8bn/Lk+fC5CsO0kX9d7G6K6IyL0Edq40t23VkzTXVoMixK0f5igjcK9Q5QEG8qDAVnpe6KrWyYHu0eQF7j690mOdUi8PaLnz3sC8bixbO+2lP5Y10aS/GlAIe6ZdDT3HlkeqCTiUO6Vq+Uj2xTd/B3mUPRxulalJOLj1bc1au951971ujYy2qroyzSSP5OFNEaJ0I0kh6qNMbKQSHKCQ/Y3692z8rR7o+qzCXVTSQ4vhKC66X+EktYD2tvNraFQX0nyTtFhomhXEh3ekdazNfqcFZCf2vgSyX+SPEf3l2v+7yW5u5MVU5UIfrTu+yTJp0jeQ/JAZ139L8l+4vmLtSV3grY6GskR6usNMdL1Vop36/h1lLCerDNaFron1QkS8tJ2uaJRi6UJsvIxHZx0tJciaf2ilI3paidcW6EoaFaR4RgRjU6I9n4CuZy7quj66DyoKo4at4nA6ZjI3SgVBRBcSUSLZjOjmYWo2ZpOfJYtke/zbQA36r4YqVf0MJI8RSkfdQAmuLzCW4RCjORokp9SoKAi8i2GAyWeBnAicjltod1JJA8VbXx0P4zlBI13tlBZsHhOlF+yRH1ZIR/SJJLHC+00y5/UR3+fBGAv5JLRT5TP7N+ap1J9VwLYTfm5d2k8a50VdbpSYaaonfEKXCxU+tORSlGZo3ffgVwO5V7yg12i4MPHDtq45xtc1sM85HL7fICwSjRYI767zyMotTNM6HGVEGaTma0JO7uEzLYDUONS95bper2zqEaKB3sFS0Lv3zX4+YW6t1NqTwhmLdLz/d24dhXdYusLjpc+5NMN6yh8OvFxI35uXQRkKzr2IgPA9oKsT2hBhWTN8Xle4CO2IVH8dAB/dAKzH4A9YokvM7tUkVAfsEglOPNDOZJkWdhvmcfMNwAVWiTZmMjdKKkuRv8BYDtp6EE6cWV4pISyCXT3bfVVpPCtiBZAD+TYOfobgP11eTqAZVpMryK3W2M/OdW/pHlcgA+nboXFl5XpN1uC8Wca4zgAjwiNlLg995SZFwJDD7jkcZMpXClF3ayI+SESlndIsNaK+VpFwx1kag9F7iSgOcglC2fdfVRbf5Ig31eAYKX61VtjajGzeWb2oFw19XIBTJGQqRZf9FVwZCyAejN7YX2Z146+LaJXb7WdcgIqBAEPUx/uAbDEpVyFfNQhyOVEpqRo3orW+BwA9wGY44Ibz0hRNDjw9KgyGMKZAXVSbA+gY/fTcj3bqvUV8hjrtX4ggf+C1nzdpuj8DWbRniSbnblwuxDDZ3QKTzCTV5AcHT0bIP7dUYClVOZWxpmLd0TPhDZ2IbncmccNMntu12ey9oSH/tWT3DO04dr5URQUGdNVszQK0tS6dq5Pgv767i8TLOtMxHASzJtyTwTazXb7Q4NpeXF06s8+0Tj8Hu1r17eJ7caxjfpN+fog0+hsd6LNf8v90GVa6u+zIzfEJPm6Qv1xur4mnDjjTMb5cpuUq/4i1Q2WCUytmxqdsuPdMHV6d4rkZ7UOR8jEpvZVn+MChrcqQg3tY77TBQVKSF4n18tAZ7qO1hxntCab5Zpa599UKXQyjQIsu0cmY7lzU9STvDDh+eGqDyb6sdp33jdqv0xuI292V2l9pB09dtS1CtevceGsgTzjqtS5Bzu5swhSOi1s540oAz9wDxWasL4yPwLKqZX2mCIUGIIXAwB8r6Ptj6C3gCTDWXuvOW2RBXAYyWHOzArP7622M2rjAgBHm9lX9TnBmZ5tant0ArKsdO8vXcfUGH+6ekh6/whUl4ZdLWRhDh3uJAQz0qXpmLRpbUSzNDoy+VMBuQi5r42QZ08cUhH6cqzQLgEMJPl5IYFb9e7LzexmM1vUlf3GAZXK5P692p+s6s8BeILkN+TTPkXvmIdcnptfT+Es0LDfuUJ0X6rUlltUFxz3C9XeoQqu3Kn+NgqhNKPjBKXLzOx3Chj2UkpMk3OdlLkAVrtQ7LtCiMGF0qQ2rxRy3cbMrjCzzLrsy5YQ6pXPzFZy+LsSMmld7yXFepbM4Uedf3yEAmUDAbykNKYjZS28ZWZ1Pg3GzFrNbImZrXHvbjSzZSHdyszazGy+rjWHfpnZP8O+5zxrosnMFgqRt4V1YmZvmNlc9bnXhj5CLlg+nQnIMi2KtO5r0sMZ5A7XXOuEzREk9xZRzR1W2c+ZxjUAhmpCZ6Ajr2ywi1b6JOBR+j+8/1/BDHP+kRku7wnQtsPIJ1fp3lXxMQRkaSQoC5VrJdDSedwCaQmHKx3T0PlzUs7HFp7/lyLJYbwprOedNM68rnAZAm1STn+WefstMzvAzKZ09xxIZ3KnzOxlmefhEISdZOI+rOhyStHpBoe80o42wSRcGI7cktCaKeWeRkce5GQze8rMXnA+3q0VfQ73pQAsdPl2rWqrSe8fpo+n9yo9638Ma6j8fqOk5D9P8oc6vXtd1l7Sfv2YrrXy91VrDmsV2V4oHhmjAz8OQi6vGABmmFktyYNF77vNbFa+w6fXNdiRL784svIsqS0ph/KNaVEXSvN5B7mE0xotqoVuMHOQOxFnjBgoC2Afkq+4xZOShq2Tr2KJe99tcsLGJ9lkHYJZo0lukUauD6dNu368jNxWshFqe1WCwJird2c0hkXdkRn6rpdTfztdm5lPAIj5l5I8R+ktI8UwDW688yRo3nGpTebqFogOi9V3aF/wrcglyJdLSL6eoFg+Lnqk0MVe+r9MSux65E5OXxAW+LqeVOOEZAOA80hOE/LrB+Bg3fYGgJsT/LOPiOmbkUvRCtZIRjR8F7ntdWuEPrMAsi54EayAWcjtglkplDUTubMFg8+UJKcDqNS1exLWzlzkNi74JO3XlEK0v+Z+qBTA48gdtLG6O1sPwwEYXbjvNeUPVpFsVPDqVvVtEHKpTM+4U9BrdCjH1nBJ/J2cvt6VwFFXn80bSHHnR7aHE9I3VulMK/QX6lprZisTotTVzoxsiI+c11axoRIO9QBWu8FXOO3QECB2lO4xUEzRZmb1efpYon6k1X5bgq9moPrZEDbdrwO6qnHm+rLOfqzMjbNSNGwN0X+3Zzafdt1KfzbF+VnKeysPWQDr++cOJBjK5Db5upTkT83sMUfv9bIrJGQ/SADtJwQ5CrndG5eGn5oocCxVKuHgCVOUtFV9tXyn6Qh1tui+ynxrrNBc5bk3bDsMLqO1WntNG4KptX5OF0Keho4tliGyP1xC9y2Z2SuLvxy5DgKyJ52g64vBNtVJ7axvm8FPbabESEu1z7rTX7H8GO8KCc5bI7c54AUJuM2OaTeF3weSKb8vcilabRKUg5BLeF8ogb3czBZuDmtxU0aQiT/Gk+Q3SILKST+kk+/5Tn6wC50dbvlx2+kq2umukCjgoGZXnilE9w21qDfEz27m+bkNroswihB8wYNRu/rTrd1EkIk/GbwxhJA7PakUuWPgMpuTot6iEWSR+JtvKaQct6R3buHzt0ko2GIplmIplk1WUMa/510sxVIsxVIsxVIsxVIsxVIsPYC6DSicKF4sxVIsmxjDFrinrEip9VY+CLIVBWSxFMumXxK3G0ZHDKa7sttlfQrtLVY65rY7ZovLrliKpViKpUD5D9rD7lwF81XSAAAAAElFTkSuQmCC';
async function makeWelcomeCard({ avatarBuf, name, count }) {
  const mod = require('jimp');
  const Jimp = mod.Jimp || mod;
  const loadFont = mod.loadFont || Jimp.loadFont;
  const fonts = require('jimp/fonts');
  const W = 1024, H = 500;
  const bg = new Jimp({ width: W, height: H, color: 0x000000ff });
  const d = bg.bitmap.data;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const CX = 690, CY = 240;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const dx = x - CX, dy = y - CY;
      const dist = Math.hypot(dx, dy);
      const glow = Math.max(0, 1 - dist / 520);
      const ang = Math.atan2(dy, dx);
      const u = (x * 0.8 + y) ;
      const band = Math.pow(Math.max(0, Math.sin(u / 38)), 14) * 46;
      const band2 = (Math.abs(((u + 11) % 97) - 48) < 1.2) ? 34 : 0;
      const hx = (Math.abs((x % 48) - 24) < 0.7 && (y % 48) < 20) ? 10 : 0;
      const hy = (Math.abs((y % 48) - 24) < 0.7 && (x % 48) < 20) ? 10 : 0;
      const ray = band + band2 * Math.max(0, 1 - dist / 650);
      const ray2 = hx + hy;
      const stripe = 0, scan = 0;
      const vig = Math.max(0, Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)) - 0.75) * 40;
      const v = Math.max(0, Math.min(255, 8 + glow * glow * 62 + ray + ray2 + stripe + scan - vig));
      d[i] = v; d[i + 1] = v; d[i + 2] = Math.min(255, v + 3); d[i + 3] = 255;
    }
  }
  // جزيئات مضيئة (bokeh)
  for (let n = 0; n < 60; n++) {
    const px = rnd() * W, py = rnd() * H, r = 1 + rnd() * (n % 9 === 0 ? 7 : 3), a = 0.25 + rnd() * 0.6;
    for (let y = Math.max(0, Math.floor(py - r - 1)); y < Math.min(H, py + r + 1); y++) {
      for (let x = Math.max(0, Math.floor(px - r - 1)); x < Math.min(W, px + r + 1); x++) {
        const k = Math.max(0, 1 - (Math.abs(x - px) + Math.abs(y - py)) / (r * 1.4)) * a * 230;
        const i = (y * W + x) * 4;
        d[i] = Math.min(255, d[i] + k); d[i + 1] = Math.min(255, d[i + 1] + k); d[i + 2] = Math.min(255, d[i + 2] + k);
      }
    }
  }
  // شرايط مائلة في الركن (لمسة جيمنج)
  const slash = (x0, y0, w, h, sk, val) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = Math.floor(x0 + x + (h - y) * sk), py = y0 + y;
      if (px < 0 || px >= W || py < 0 || py >= H) continue;
      const i = (py * W + px) * 4; d[i] = d[i + 1] = d[i + 2] = val;
    }
  };
  for (let k = 0; k < 4; k++) slash(900 + k * 26, 0, 8, 60, -0.6, 240 - k * 55); slash(0, 440, 120, 6, 0, 200);
  for (let x = 0; x < W; x++) for (const y of (x % 40 < 28 ? [0, 1, H - 2, H - 1] : [])) { const i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = 245; }

  // الصورة الشخصية + حلقة + هالة
  const av = await Jimp.read(avatarBuf);
  av.resize({ w: 290, h: 290 });
  av.circle();
  const S = 380, ring = new Jimp({ width: S, height: S, color: 0x00000000 });
  const rd = ring.bitmap.data, c0 = S / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const r = Math.hypot(x - c0, y - c0), i = (y * S + x) * 4;
    let a = 0, v = 240;
    if (r <= 157) a = 255;
    else if (r <= 175 && r >= 166) { a = 200; }
    else if (r > 157) { a = Math.max(0, 1 - (r - 157) / 33) * 70; }
    rd[i] = rd[i + 1] = rd[i + 2] = 245; rd[i + 3] = a;
  }
  bg.composite(ring, 17, 60);
  bg.composite(av, 62, 105);

  // النصوص: بنرسمها بحجم كبير وبنصغّر لتناسب العرض
  const f64 = await loadFont(fonts.SANS_64_WHITE);
  const f32 = await loadFont(fonts.SANS_32_WHITE);
  const textImg = async (font, text, maxW, maxH, bold, rgb) => {
    const w = Math.max(10, mod.measureText ? mod.measureText(font, text) : text.length * 34) + 8;
    const t = new Jimp({ width: w + 4, height: 90, color: 0x00000000 });
    t.print({ font, x: 0, y: 0, text });
    if (bold) { const t2 = t.clone(); t.composite(t2, 2, 0); t.composite(t2, 0, 1); }
    if (rgb) { const td = t.bitmap.data; for (let k = 0; k < td.length; k += 4) { td[k] = rgb[0]; td[k + 1] = rgb[1]; td[k + 2] = rgb[2]; } }
    const sc = Math.min(maxW / t.bitmap.width, maxH / t.bitmap.height, 1.6);
    t.resize({ w: Math.max(1, Math.round(t.bitmap.width * sc)), h: Math.max(1, Math.round(t.bitmap.height * sc)) });
    return t;
  };
  const X = 430, MAXW = 570;
  const plate = (x0, y0, w, h, sk, rgb, border) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = Math.floor(x0 + x + (h - y) * sk), py = y0 + y;
      if (px < 0 || px >= W || py < 0 || py >= H) continue;
      const edge = border && (y < 3 || y >= h - 3 || x < 3 || x >= w - 3);
      const c = edge ? border : rgb;
      const i = (py * W + px) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
    }
  };
  const shown = String(name).replace(/[^\x20-\x7E]/g, '').trim() || 'NEW MEMBER';
  // WELCOME TO + خط ممتد
  bg.composite(await textImg(f64, 'WELCOME TO', 260, 44, true, [190, 190, 195]), X, 62);
  plate(X + 285, 82, 290, 4, 0.0, [245, 245, 245], null);
  plate(X + 285, 92, 150, 2, 0.0, [140, 140, 145], null);
  // لوحة بيضا لاسم السيرفر
  plate(X - 6, 120, 585, 78, 0.35, [245, 245, 245], null);
  bg.composite(await textImg(f64, 'NEGATIVExESPORTS', 500, 52, true, [8, 8, 8]), X + 22, 133);
  // اسم العضو كبير على الخلفية
  bg.composite(await textImg(f64, shown.slice(0, 18), 570, 100, true, [255, 255, 255]), X, 226);
  plate(X, 338, 570, 5, 0.0, [245, 245, 245], null);
  plate(X, 350, 120, 5, 0.0, [245, 245, 245], null);
  // رقم العضو: لوحة رمادي + لوحة بيضا
  plate(X - 6, 385, 170, 54, 0.35, [60, 60, 64], null);
  bg.composite(await textImg(f64, 'MEMBER', 130, 30, false, [235, 235, 235]), X + 14, 397);
  plate(X + 150, 385, 200, 54, 0.35, [245, 245, 245], null);
  bg.composite(await textImg(f64, '#' + count, 160, 38, true, [8, 8, 8]), X + 175, 393);
  // علامات ببجي تحت الشمال
  const pubg = await Jimp.read(Buffer.from(PUBG_MARKS_B64, 'base64'));
  bg.composite(pubg, 34, 455);
  return await bg.getBuffer('image/png');
}

client.on(Events.GuildMemberAdd, async (member) => {
  try {
    if (await antiRaidCheck(member)) return;
  } catch (e) {
    console.error('⚠️ antiraid:', e.message);
  }
  try {
    const ar = guildData(member.guild.id).autorole;
    const rid = ar && (member.user.bot ? ar.bots : ar.members);
    if (rid) await member.roles.add(rid, 'autorole').catch((e) => console.error('⚠️ autorole:', e.message));
  } catch (e) {
    console.error('⚠️ autorole:', e.message);
  }
  const w = guildData(member.guild.id).welcome;
  if (!w) return;
  const ch = await member.guild.channels.fetch(w.channelId).catch(() => null);
  if (!ch || !ch.isTextBased()) return;
  const text = w.message
    .replaceAll('{user}', `<@${member.id}>`)
    .replaceAll('{server}', member.guild.name)
    .replaceAll('{count}', String(member.guild.memberCount));
  const payload = { content: text, allowedMentions: { users: [member.id] } };
  let cardDone = false;
  if (w.card) {
    try {
      const av = await downloadImage(member.user.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true }));
      const png = await makeWelcomeCard({ avatarBuf: av, name: member.user.username, count: member.guild.memberCount });
      payload.files = [new AttachmentBuilder(png, { name: 'welcome.png' })];
      cardDone = true;
    } catch (e) {
      console.error('⚠️ كارت الترحيب (محتاج npm i jimp):', e.message);
    }
  }
  if (!cardDone && w.banner) {
    const file = path.join(DATA_DIR, w.banner);
    if (fs.existsSync(file)) {
      payload.embeds = [new EmbedBuilder().setColor(CONFIG.FEEDBACK_COLOR).setImage(`attachment://${w.banner}`)];
      payload.files = [new AttachmentBuilder(file, { name: w.banner })];
    }
  }
  ch.send(payload).catch((e) => console.error('⚠️ تعذر إرسال رسالة الترحيب:', e.message));
});

// لو حد عدّل رسالته وحط فيها لينك أو شتيمة
client.on(Events.MessageUpdate, async (oldMsg, newMsg) => {
  try {
    let msg = newMsg;
    if (!msg.guild) return;
    if (msg.partial) msg = await msg.fetch().catch(() => null);
    if (!msg || !msg.author || msg.author.bot || msg.webhookId) return;
    if (oldMsg && oldMsg.content === msg.content) return;
    const d = guildData(msg.guild.id);
    if (!d.automod.enabled) return;
    await handleAutomod(msg, d, true);
  } catch (e) {
    console.error('⚠️ AutoMod (تعديل رسالة):', e.message);
  }
});

// لو حد مسح رسالة تسجيله، يتشال من القايمة
client.on(Events.MessageDelete, (msg) => {
  if (!msg.guildId) return;
  handleDeletedRegistration(msg.guildId, msg.id).catch((e) => console.error('⚠️ خطأ في حذف تسجيل:', e.message));
});
client.on(Events.MessageBulkDelete, (msgs, channel) => {
  const guildId = channel && channel.guildId;
  if (!guildId) return;
  for (const id of msgs.keys()) {
    handleDeletedRegistration(guildId, id).catch((e) => console.error('⚠️ خطأ في حذف تسجيل:', e.message));
  }
});

// الرول Muted يتطبق على أي روم جديد
client.on(Events.ChannelCreate, async (channel) => {
  if (!channel.guild || !channel.permissionOverwrites) return;
  const roleId = guildData(channel.guild.id).mutedRoleId;
  const role = roleId ? channel.guild.roles.cache.get(roleId) : null;
  if (!role) return;
  await channel.permissionOverwrites
    .edit(role, { SendMessages: false, AddReactions: false, Speak: false })
    .catch(() => null);
});

const webhookClients = new Map();

const BANNER_FILE = path.join(DATA_DIR, 'feedback_banner.bin');
const OLD_BANNER_FILE = path.join(DATA_DIR, 'feedback_banner.jpg');

// بيعرف نوع الصورة الحقيقي من محتواها (مش من الامتداد)
function detectImageExt(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.toString('ascii', 0, 4) === 'GIF8') return 'gif';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

async function downloadImage(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (!detectImageExt(buf)) throw new Error('الملف مش صورة صالحة');
  return buf;
}

function getBanner() {
  if (!fs.existsSync(BANNER_FILE) && fs.existsSync(OLD_BANNER_FILE)) {
    fs.renameSync(OLD_BANNER_FILE, BANNER_FILE);
  }
  if (!fs.existsSync(BANNER_FILE)) return null;
  const buf = fs.readFileSync(BANNER_FILE);
  const ext = detectImageExt(buf);
  if (!ext) {
    console.error('⚠️ ملف صورة الفيدباك تالف وتم حذفه. استخدم /feedback banner.');
    fs.rmSync(BANNER_FILE, { force: true });
    return null;
  }
  return { buf, name: `feedback_banner.${ext}` };
}

// بيحمّل صورة الفيدباك مرة واحدة ويحفظها على الموبايل (لينك ديسكورد بينتهي)
async function ensureFeedbackBanner() {
  if (getBanner()) return;
  try {
    fs.writeFileSync(BANNER_FILE, await downloadImage(CONFIG.FEEDBACK_BANNER_URL));
    console.log('✅ تم تحميل صورة الفيدباك.');
  } catch (e) {
    console.error('⚠️ تعذر تحميل صورة الفيدباك (اللينك غالبًا انتهى):', e.message);
  }
}

const COLOR_NAMES = {
  'أحمر': 0xed4245, 'احمر': 0xed4245, red: 0xed4245,
  'أخضر': 0x57f287, 'اخضر': 0x57f287, green: 0x57f287,
  'أزرق': 0x3498db, 'ازرق': 0x3498db, blue: 0x3498db,
  'أسود': 0x000001, 'اسود': 0x000001, black: 0x000001,
  'أبيض': 0xffffff, 'ابيض': 0xffffff, white: 0xffffff,
  'ذهبي': 0xf1c40f, gold: 0xf1c40f, yellow: 0xf1c40f, 'أصفر': 0xf1c40f, 'اصفر': 0xf1c40f,
  'بنفسجي': 0x9b59b6, purple: 0x9b59b6,
  'برتقالي': 0xe67e22, orange: 0xe67e22,
  'وردي': 0xff69b4, pink: 0xff69b4,
  'غامق': 0x1e1f22, dark: 0x1e1f22,
};

function parseColor(input) {
  const v = String(input || '').trim().toLowerCase();
  if (v in COLOR_NAMES) return COLOR_NAMES[v];
  const m = v.match(/^#?([0-9a-f]{6})$/);
  return m ? parseInt(m[1], 16) : null;
}

async function handleFeedback(message, fb, d) {
  const text = message.content?.trim();
  const img = message.attachments.find((a) => a.contentType?.startsWith('image/'));
  if (!text && !img) return;

  if (!webhookClients.has(fb.webhookId)) {
    webhookClients.set(fb.webhookId, new WebhookClient({ id: fb.webhookId, token: fb.token }));
  }
  const wh = webhookClients.get(fb.webhookId);
  const avatar = message.author.displayAvatarURL({ extension: 'png', size: 512 });

  const embed = new EmbedBuilder()
    .setAuthor({ name: CONFIG.ORG_NAME })
    .setDescription(text || ' ')
    .setThumbnail(avatar)
    .setColor(CONFIG.FEEDBACK_COLOR)
    .setFooter({ text: formatNow() });
  if (img && isValidUrl(img.url)) embed.setImage(img.url);

  await botDelete(message);

  await wh.send({
    username: message.member?.displayName || message.author.username,
    avatarURL: avatar,
    embeds: [embed],
  });

  // الصورة الثابتة بعد كل فيدباك
  let banner = getBanner();
  if (!banner) {
    await ensureFeedbackBanner();
    banner = getBanner();
  }

  const bannerEmbed = new EmbedBuilder().setColor(d.bannerColor ?? CONFIG.FEEDBACK_COLOR);
  const payload = { embeds: [bannerEmbed] };
  if (banner) {
    bannerEmbed.setImage(`attachment://${banner.name}`);
    payload.files = [new AttachmentBuilder(banner.buf, { name: banner.name })];
  } else if (isValidUrl(CONFIG.FEEDBACK_BANNER_URL)) {
    bannerEmbed.setImage(CONFIG.FEEDBACK_BANNER_URL);
  } else {
    console.error('⚠️ مفيش صورة فيدباك. استخدم /feedback banner لتحديد صورة.');
    return;
  }
  await message.channel
    .send(payload)
    .catch((e) => console.error('⚠️ فشل إرسال صورة الفيدباك:', e.message));
}

// ======================= اختصارات بالكتابة =======================
// الاختصارات بتتحدد بأمر /shortcut (open / close / kick / ban / mute / unmute / lock / unlock / purge)
async function handleShortcut(message, d) {
  const raw = (message.content || '').trim();
  if (!raw || raw.length > 300 || !message.member) return false;
  const perms = message.member.permissions;
  const word = raw.split(/\s+/)[0].toLowerCase();
  const action = d.shortcuts && d.shortcuts[word];
  if (!action) return false;
  const reply = async (t) => {
    const m = await message.reply({ content: t, allowedMentions: { parse: [] } }).catch(() => null);
    if (m) setTimeout(() => m.delete().catch(() => null), 6000);
  };

  if (action === 'open' && raw.split(/\s+/).length === 1) {
    if (!perms.has(PermissionFlagsBits.ManageMessages)) return false;
    if (!d.slotSetup) { await reply('❌ مفيش روم تسجيل. استخدم /slotsetup set الأول.'); return true; }
    await message.delete().catch(() => null);
    await openRegistration(message.guild, { channelId: d.slotSetup.channelId, clear: true, message: '', roleId: null });
    return true;
  }
  if (action === 'close' && raw.split(/\s+/).length === 1) {
    if (!perms.has(PermissionFlagsBits.ManageMessages)) return false;
    if (!d.slotSetup) { await reply('❌ مفيش روم تسجيل. استخدم /slotsetup set الأول.'); return true; }
    await message.delete().catch(() => null);
    await closeRegistration(message.guild, d, null, null);
    return true;
  }
  if (action === 'mute' || action === 'unmute') {
    if (!perms.has(PermissionFlagsBits.ModerateMembers)) return false;
    const target = message.mentions.members && message.mentions.members.first();
    if (!target) return false;
    if (target.id === message.guild.ownerId || target.id === message.author.id) { await reply('❌ مينفعش.'); return true; }
    if (message.author.id !== message.guild.ownerId && message.member.roles.highest.position <= target.roles.highest.position) {
      await reply('❌ رتبته أعلى منك أو زيك.'); return true;
    }
    if (!target.moderatable) { await reply('❌ رتبة البوت أقل من العضو ده.'); return true; }
    try {
      if (action === 'mute') {
        const mins = Math.min(Math.max(parseInt((raw.replace(/<@!?\d+>/g, '').match(/\d+/) || ['10'])[0], 10) || 10, 1), 40320);
        await target.timeout(mins * 60 * 1000, `by ${message.author.tag}`);
        await message.react('🔇').catch(() => null);
        await reply(`🔇 تم ميوت **${target.user.tag}** لمدة ${mins} دقيقة.`);
      } else {
        await target.timeout(null, `by ${message.author.tag}`);
        await message.react('🔊').catch(() => null);
        await reply(`🔊 تم فك الميوت عن **${target.user.tag}**.`);
      }
    } catch (e) {
      await reply(`❌ فشل: ${e.message}`);
    }
    return true;
  }
  if (action === 'lock' || action === 'unlock') {
    if (!perms.has(PermissionFlagsBits.ManageChannels)) return false;
    if (raw.split(/\s+/).length !== 1 || !message.channel.permissionOverwrites) return false;
    try {
      await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: action === 'lock' ? false : null });
      await message.delete().catch(() => null);
      await message.channel.send({ content: action === 'lock' ? '🔒 الروم اتقفل.' : '🔓 الروم اتفتح.', allowedMentions: { parse: [] } }).catch(() => null);
    } catch (e) {
      await reply(`❌ فشل: ${e.message}`);
    }
    return true;
  }
  if (action === 'purge') {
    if (!perms.has(PermissionFlagsBits.ManageMessages)) return false;
    const n = parseInt(raw.split(/\s+/)[1], 10);
    if (!n || n < 1) return false;
    try {
      await message.delete().catch(() => null);
      const del = await message.channel.bulkDelete(Math.min(n, 100), true);
      await reply(`🧹 اتمسح ${del.size} رسالة.`);
    } catch (e) {
      await reply(`❌ فشل: ${e.message}`);
    }
    return true;
  }
  if (action === 'kick' || action === 'ban') {
    const isBan = action === 'ban';
    if (!perms.has(isBan ? PermissionFlagsBits.BanMembers : PermissionFlagsBits.KickMembers)) return false;
    const target = message.mentions.members && message.mentions.members.first();
    if (!target) return false;
    const reason = raw.replace(/<@!?\d+>/g, '').replace(word, '').trim() || 'بدون سبب';
    if (target.id === message.guild.ownerId || target.id === message.author.id) { await reply('❌ مينفعش.'); return true; }
    if (message.author.id !== message.guild.ownerId && message.member.roles.highest.position <= target.roles.highest.position) {
      await reply('❌ رتبته أعلى منك أو زيك.'); return true;
    }
    if (isBan ? !target.bannable : !target.kickable) { await reply('❌ رتبة البوت أقل من العضو ده.'); return true; }
    try {
      if (isBan) await target.ban({ reason: `${reason} | by ${message.author.tag}` });
      else await target.kick(`${reason} | by ${message.author.tag}`);
      await message.react(isBan ? '🔨' : '👢').catch(() => null);
      await reply(`${isBan ? '🔨 تم الباند' : '👢 تم الطرد'} لـ **${target.user.tag}**`);
    } catch (e) {
      await reply(`❌ فشل: ${e.message}`);
    }
    return true;
  }
  return false;
}

client.on(Events.MessageCreate, async (message) => {
  // البوت ما يردش على نفسه (عشان ما يحصلش لوب)
  if (!message.guild || message.author.id === client.user.id) return;
  const d = guildData(message.guild.id);

  try {
    // الصورة التلقائية: بترد على الكل، حتى البوتات والويب هوك
    // روم الفيدباك ليه صورته الخاصة، فالأوتو فوتو ما يشتغلش فيه (عشان ما تتكررش)
    const isFeedbackChannel = d.feedback && d.feedback.channelId === message.channel.id;
    const photo = isFeedbackChannel ? null : normalizePhoto(d.autophoto[message.channel.id]);
    if (photo) {
      if (photo.delay > 0) setTimeout(() => sendAutoPhoto(message, photo), photo.delay * 1000);
      else sendAutoPhoto(message, photo);
    }

    // باقي الأنظمة للأعضاء العاديين بس
    if (message.author.bot || message.webhookId) return;

    // اختصارات الأدمن بالكتابة
    if (await handleShortcut(message, d)) return;

    // الحماية التلقائية (سبام / شتايم / لينكات)
    if (await handleAutomod(message, d)) return;

    // الفيدباك
    if (d.feedback && message.channel.id === d.feedback.channelId) {
      await handleFeedback(message, d.feedback, d);
      return;
    }

    // تسجيل السلوتات
    if (d.slotSetup && message.channel.id === d.slotSetup.channelId) {
      await handleSlotRegistration(message, d);
      return;
    }

    // تكرار الرسايل في الرومات المحددة
    const rep = d.repeat[message.channel.id];
    if (rep) await handleRepeat(message, rep);

    // الرد التلقائي
    if (d.autoreply.enabled && message.content) {
      const text = message.content.toLowerCase();
      const rule = d.autoreply.rules.find((r) => text.includes(r.trigger));
      if (rule) await runAutoReply(message, rule);
    }

    // الرياكت حسب الرول
    await applyRoleReacts(message, d);
  } catch (err) {
    console.error('❌ خطأ في معالجة الرسالة:', err);
  }
});

// صفحة لوحة التحكم (HTML)
const DASHBOARD_HTML = "<!doctype html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>لوحة تحكم البوت</title>\n<style>\n:root{--bg:#0d1017;--panel:#151a26;--panel2:#1b2132;--line:#262d42;--text:#e8ecf6;--mute:#8f9ab5;--acc:#7c5cff;--acc2:#22d3ee;--ok:#34d399;--bad:#f87171;--warn:#fbbf24}\n*{box-sizing:border-box}\nbody{margin:0;background:radial-gradient(1200px 600px at 80% -10%,#1d1640 0,transparent 60%),var(--bg);color:var(--text);font-family:\"Segoe UI\",Tahoma,Arial,sans-serif;min-height:100vh}\nbutton,input,select,textarea{font:inherit;color:inherit}\n.login{max-width:380px;margin:12vh auto;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:28px;text-align:center;box-shadow:0 20px 60px #0008}\n.login h1{margin:0 0 6px;font-size:22px}.login p{color:var(--mute);margin:0 0 18px}\n.login input{width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);margin-bottom:12px;text-align:center}\n.btn{background:linear-gradient(135deg,var(--acc),#5b8cff);border:0;border-radius:12px;padding:10px 18px;cursor:pointer;font-weight:600;color:#fff;transition:.15s}\n.btn:hover{filter:brightness(1.12);transform:translateY(-1px)}\n.btn.ghost{background:var(--panel2);border:1px solid var(--line);color:var(--text)}\n.btn.danger{background:linear-gradient(135deg,#ef4444,#f97316)}\n.btn.sm{padding:6px 12px;font-size:13px;border-radius:9px}\n.err{color:var(--bad);min-height:20px;margin-top:6px;font-size:14px}\nheader{display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:12px 18px;border-bottom:1px solid var(--line);background:#0d1017cc;backdrop-filter:blur(10px);position:sticky;top:0;z-index:5}\n.brand{display:flex;align-items:center;gap:10px;font-weight:700}\n.brand img{width:34px;height:34px;border-radius:50%}\n.pill{background:var(--panel2);border:1px solid var(--line);border-radius:999px;padding:5px 12px;font-size:13px;color:var(--mute)}\n.pill b{color:var(--text)}\n.sp{flex:1}\nselect,input[type=text],input[type=number]{background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-width:0}\nselect:focus,input:focus{outline:2px solid var(--acc);outline-offset:-1px}\n.wrap{display:flex;gap:18px;padding:18px;align-items:flex-start}\nnav{width:210px;flex-shrink:0;position:sticky;top:78px;display:flex;flex-direction:column;gap:6px}\nnav button{display:flex;gap:10px;align-items:center;text-align:right;background:transparent;border:1px solid transparent;border-radius:12px;padding:11px 12px;cursor:pointer;color:var(--mute)}\nnav button:hover{background:var(--panel)}\nnav button.on{background:linear-gradient(135deg,#7c5cff33,#22d3ee22);border-color:#7c5cff66;color:var(--text)}\nmain{flex:1;min-width:0;display:flex;flex-direction:column;gap:14px}\n.card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:16px}\n.card h3{margin:0 0 10px;font-size:16px}\n.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}\n.stat{background:var(--panel2);border:1px solid var(--line);border-radius:14px;padding:14px}\n.stat small{color:var(--mute);display:block;margin-bottom:6px}.stat b{font-size:20px}\n.ok{color:var(--ok)}.bad{color:var(--bad)}.warn{color:var(--warn)}\n.cmd summary{cursor:pointer;display:flex;gap:10px;align-items:baseline;list-style:none}\n.cmd summary::-webkit-details-marker{display:none}\n.cmd .name{font-weight:700;color:var(--acc2);font-family:monospace;font-size:16px}\n.cmd .desc{color:var(--mute);font-size:14px}\n.cmd[open] summary{margin-bottom:12px}\n.fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:12px 0}\nlabel.f{display:flex;flex-direction:column;gap:5px;font-size:13px;color:var(--mute)}\nlabel.f span b{color:var(--bad)}\nlabel.f input,label.f select{width:100%;color:var(--text)}\n.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}\n.out{margin-top:12px;display:flex;flex-direction:column;gap:8px}\n.msg{background:var(--panel2);border:1px solid var(--line);border-radius:12px;padding:12px;white-space:pre-wrap;word-break:break-word;font-size:14px}\n.msg.e{border-color:#f8717166;color:var(--bad)}\n.embed{border-inline-start:4px solid var(--acc);background:var(--panel2);border-radius:10px;padding:12px;margin-top:8px}\n.embed h4{margin:0 0 6px}.embed .fl{margin-top:8px}.embed .fl b{display:block;font-size:13px}\ntable{width:100%;border-collapse:collapse;font-size:14px}\nth,td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:right}\nth{color:var(--mute);font-weight:500;font-size:13px}\ntd img{width:22px;height:22px;border-radius:5px;vertical-align:middle;margin-inline-end:6px}\n.tag{font-size:11px;border-radius:999px;padding:2px 8px;background:#7c5cff33;color:#c4b5ff;margin-inline-start:6px}\n.empty td{color:#5d6784}\n.toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:var(--panel);border:1px solid var(--line);padding:10px 16px;border-radius:12px;z-index:9}\n@media(max-width:820px){.wrap{flex-direction:column;padding:12px}nav{width:100%;flex-direction:row;overflow-x:auto;position:static}nav button{white-space:nowrap}}\n</style>\n</head>\n<body>\n<div id=\"app\"></div>\n<script>\nconst CATS = [\n  { id: 'overview', icon: '📊', title: 'نظرة عامة' },\n  { id: 'scrims', icon: '🎮', title: 'السكريمات', cmds: ['scrim', 'open', 'close', 'scrimcancel', 'scrimdelay', 'scrimresult', 'calc', 'scrimblacklist', 'mapbanner'] },\n  { id: 'slots', icon: '🎟️', title: 'السلوتات', cmds: ['slotsetup', 'slotlist', 'slotping', 'slotexport'] },\n  { id: 'mod', icon: '🛡️', title: 'الإدارة', cmds: ['ban', 'unban', 'kick', 'timeout', 'untimeout', 'mute', 'unmute', 'warn', 'warnings', 'clearwarnings', 'purge', 'slowmode', 'lock', 'unlock', 'lockdown', 'automod', 'nick', 'move', 'disconnect'] },\n  { id: 'roles', icon: '🎭', title: 'الرولات', cmds: ['giverole', 'removerole', 'temprole', 'role_react', 'inrole'] },\n  { id: 'auto', icon: '⚙️', title: 'الأتمتة', cmds: ['autoreply', 'autophoto', 'repeat', 'welcome', 'feedback', 'announce', 'ticket', 'say', 'poll'] },\n  { id: 'music', icon: '🎵', title: 'الموسيقى', cmds: ['play'] },\n  { id: 'info', icon: 'ℹ️', title: 'معلومات', cmds: ['help', 'ping', 'userinfo', 'avatar', 'serverinfo', 'backup', 'restore'] },\n];\nconst S = { key: sessionStorage.getItem('dk') || '', state: null, guildId: localStorage.getItem('dg') || '', guild: null, ctx: '', page: 'overview', timer: null };\n\nfunction h(tag, attrs, ...kids) {\n  const el = document.createElement(tag);\n  for (const [k, v] of Object.entries(attrs || {})) {\n    if (k === 'class') el.className = v;\n    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);\n    else if (v === true) el.setAttribute(k, '');\n    else if (v !== false && v != null) el.setAttribute(k, v);\n  }\n  for (const kid of kids.flat()) {\n    if (kid == null || kid === false) continue;\n    el.append(typeof kid === 'object' && kid.nodeType ? kid : document.createTextNode(String(kid)));\n  }\n  return el;\n}\n\nasync function api(path, opts = {}) {\n  const res = await fetch(path, {\n    method: opts.method || 'GET',\n    headers: { 'x-dashboard-key': S.key, 'Content-Type': 'application/json' },\n    body: opts.body ? JSON.stringify(opts.body) : undefined,\n  });\n  if (res.status === 401) { logout(); throw new Error('الباسورد غلط'); }\n  const data = await res.json();\n  if (!res.ok) throw new Error(data.error || 'حصل خطأ');\n  return data;\n}\n\nfunction toast(text) {\n  const t = h('div', { class: 'toast' }, text);\n  document.body.append(t);\n  setTimeout(() => t.remove(), 2600);\n}\n\nfunction pretty(text) {\n  const g = S.guild;\n  return String(text || '')\n    .replace(/<@&(\\d+)>/g, (_, id) => '@' + ((g && g.roles.find((r) => r.id === id)) || { name: id }).name)\n    .replace(/<#(\\d+)>/g, (_, id) => '#' + ((g && g.channels.find((c) => c.id === id)) || { name: id }).name)\n    .replace(/<@!?(\\d+)>/g, (_, id) => '@' + id)\n    .replace(/<t:(\\d+)(?::[a-zA-Z])?>/g, (_, n) => new Date(Number(n) * 1000).toLocaleString('ar-EG'))\n    .replace(/<a?:\\w+:(\\d+)>/g, '▫️');\n}\n\nfunction uptimeText(sec) {\n  const d = Math.floor(sec / 86400), hh = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);\n  return (d ? d + ' يوم ' : '') + (hh ? hh + ' س ' : '') + m + ' د';\n}\n\n/* ---------------- login ---------------- */\nfunction logout() {\n  sessionStorage.removeItem('dk'); S.key = '';\n  clearInterval(S.timer);\n  renderLogin();\n}\n\nfunction renderLogin(msg) {\n  const input = h('input', { type: 'password', placeholder: 'باسورد لوحة التحكم', autofocus: true });\n  const err = h('div', { class: 'err' }, msg || '');\n  const go = async () => {\n    S.key = input.value.trim();\n    try { await boot(); sessionStorage.setItem('dk', S.key); } catch (e) { err.textContent = e.message; S.key = ''; }\n  };\n  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });\n  $app().replaceChildren(h('div', { class: 'login' }, h('h1', {}, '🎛️ لوحة تحكم البوت'), h('p', {}, 'ادخل الباسورد للمتابعة'), input, h('button', { class: 'btn', onclick: go }, 'دخول'), err));\n}\nconst $app = () => document.getElementById('app');\n\n/* ---------------- boot ---------------- */\nasync function boot() {\n  S.state = await api('/api/state');\n  if (!S.state.guilds.find((g) => g.id === S.guildId)) S.guildId = S.state.guilds[0] ? S.state.guilds[0].id : '';\n  await loadGuild();\n  renderShell();\n  clearInterval(S.timer);\n  S.timer = setInterval(tick, 5000);\n}\n\nconst textChannels = () => (S.guild ? S.guild.channels.filter((c) => c.type === 0 || c.type === 5) : []);\n\nasync function loadGuild() {\n  S.guild = S.guildId ? await api('/api/guild?id=' + S.guildId) : null;\n  if (S.guild && !textChannels().find((c) => c.id === S.ctx)) S.ctx = textChannels()[0] ? textChannels()[0].id : '';\n}\n\nasync function tick() {\n  try {\n    const st = await api('/api/state');\n    S.state.bot = st.bot;\n    updateTop();\n    if (S.page === 'overview') { await loadGuild(); renderPage(); }\n  } catch (e) { /* تجاهل */ }\n}\n\nfunction updateTop() {\n  const b = S.state.bot;\n  const p = document.getElementById('ping'), u = document.getElementById('up');\n  if (p) p.textContent = (b.ping >= 0 ? b.ping : '—') + 'ms';\n  if (u) u.textContent = uptimeText(b.uptime);\n}\n\n/* ---------------- shell ---------------- */\nfunction renderShell() {\n  const b = S.state.bot;\n  const guildSel = h('select', { onchange: async (e) => { S.guildId = e.target.value; localStorage.setItem('dg', S.guildId); await loadGuild(); renderShell(); } },\n    S.state.guilds.map((g) => h('option', { value: g.id, selected: g.id === S.guildId }, g.name)));\n  const ctxSel = h('select', { title: 'القناة اللي الأوامر هتتنفذ فيها (مثلًا purge)', onchange: (e) => { S.ctx = e.target.value; } },\n    textChannels().map((c) => h('option', { value: c.id, selected: c.id === S.ctx }, '#' + c.name)));\n\n  const nav = h('nav', {}, CATS.concat(extraCat()).map((c) =>\n    h('button', { class: c.id === S.page ? 'on' : '', onclick: () => { S.page = c.id; renderShell(); } }, h('span', {}, c.icon), h('span', {}, c.title))));\n\n  $app().replaceChildren(\n    h('header', {},\n      h('div', { class: 'brand' }, b.avatar ? h('img', { src: b.avatar }) : null, h('span', {}, b.tag)),\n      h('span', { class: 'pill' }, 'Ping ', h('b', { id: 'ping' }, (b.ping >= 0 ? b.ping : '—') + 'ms')),\n      h('span', { class: 'pill' }, 'شغال من ', h('b', { id: 'up' }, uptimeText(b.uptime))),\n      h('div', { class: 'sp' }),\n      h('label', { class: 'pill' }, 'السيرفر ', guildSel),\n      h('label', { class: 'pill' }, 'القناة الحالية ', ctxSel),\n      h('button', { class: 'btn ghost sm', onclick: logout }, 'خروج')),\n    h('div', { class: 'wrap' }, nav, h('main', { id: 'page' })));\n  renderPage();\n}\n\nfunction extraCat() {\n  const used = new Set(CATS.flatMap((c) => c.cmds || []));\n  const rest = S.state.commands.filter((c) => !used.has(c.name)).map((c) => c.name);\n  return rest.length ? [{ id: 'other', icon: '🧩', title: 'أخرى', cmds: rest }] : [];\n}\n\nfunction renderPage() {\n  const main = document.getElementById('page');\n  if (!main) return;\n  if (!S.guild) { main.replaceChildren(h('div', { class: 'card' }, 'البوت مش في أي سيرفر.')); return; }\n  if (S.page === 'overview') return main.replaceChildren(...overview());\n  const cat = CATS.concat(extraCat()).find((c) => c.id === S.page);\n  const cmds = (cat.cmds || []).map((n) => S.state.commands.find((c) => c.name === n)).filter(Boolean);\n  main.replaceChildren(...cmds.map(renderCommand));\n}\n\n/* ---------------- overview ---------------- */\nasync function quick(command, sub, options, okText) {\n  try {\n    const r = await api('/api/run', { method: 'POST', body: { guild: S.guildId, command, sub, options: options || {}, channel: S.ctx } });\n    toast(r.outputs.map((o) => pretty(o.content)).filter(Boolean).join(' | ') || okText || 'تم');\n    await loadGuild(); renderPage();\n  } catch (e) { toast('❌ ' + e.message); }\n}\n\nfunction overview() {\n  const o = S.guild.overview;\n  const chName = (id) => { const c = S.guild.channels.find((x) => x.id === id); return c ? '#' + c.name : '—'; };\n  const reg = o.setup ? (o.setup.closed ? h('b', { class: 'bad' }, 'مقفول 🔒') : h('b', { class: 'ok' }, 'مفتوح ✅')) : h('b', { class: 'warn' }, 'مش متفعل');\n  const stats = h('div', { class: 'grid' },\n    h('div', { class: 'stat' }, h('small', {}, 'أعضاء السيرفر'), h('b', {}, o.members)),\n    h('div', { class: 'stat' }, h('small', {}, 'حالة التسجيل'), reg, o.setup ? h('small', {}, chName(o.setup.channelId)) : null),\n    h('div', { class: 'stat' }, h('small', {}, 'السلوتات'), h('b', {}, o.filled + ' / ' + o.capacity)),\n    h('div', { class: 'stat' }, h('small', {}, 'قايمة الانتظار'), h('b', {}, o.waiting || 0)),\n    h('div', { class: 'stat' }, h('small', {}, 'مواعيد مجدولة'), h('b', {}, o.scheduled.length)),\n    h('div', { class: 'stat' }, h('small', {}, 'تحذيرات / رولات مؤقتة'), h('b', {}, o.warnings + ' / ' + o.tempRoles)));\n\n  const scrim = o.scrim\n    ? h('div', { class: 'card' }, h('h3', {}, '🔴 سكريم شغال دلوقتي'), h('div', { class: 'row' },\n        h('span', { class: 'pill' }, 'Room ', h('b', {}, o.scrim.room)), h('span', { class: 'pill' }, 'Map ', h('b', {}, o.scrim.map)),\n        h('span', { class: 'pill' }, 'باقي ', h('b', {}, Math.floor(o.scrim.left / 60) + ':' + String(o.scrim.left % 60).padStart(2, '0')))))\n    : null;\n\n  const actions = h('div', { class: 'card' }, h('h3', {}, '⚡ إجراءات سريعة'), h('div', { class: 'row' },\n    h('button', { class: 'btn sm', onclick: () => quick('open', null, { clear: true }, 'تم فتح التسجيل') }, '🔓 فتح التسجيل الآن (Open)'),\n    h('button', { class: 'btn ghost sm', onclick: () => quick('close', null, {}, 'تم القفل') }, '🔒 قفل التسجيل (Close)'),\n    h('button', { class: 'btn danger sm', onclick: () => quick('scrimcancel', null, {}, 'تم الإلغاء') }, '⛔ إلغاء السكريم'),\n    h('button', { class: 'btn ghost sm', onclick: () => quick('ping', null, {}) }, '🏓 Ping')));\n\n  const rows = o.slots.map((s) => h('tr', s.team ? {} : { class: 'empty' },\n    h('td', {}, String(s.slot).padStart(2, '0')),\n    h('td', {}, s.logo ? h('img', { src: s.logo }) : null, s.team || '—', s.kind && s.kind !== 'normal' ? h('span', { class: 'tag' }, s.kind === 'pinned' ? '📌 مثبت' : '⭐ أولوية') : null),\n    h('td', {}, s.captain || ''),\n    h('td', {}, s.team ? h('button', { class: 'btn danger sm', onclick: () => quick('slotlist', 'remove', { slot: s.slot }) }, 'حذف') : '')));\n  const table = h('div', { class: 'card' }, h('h3', {}, '🎟️ قايمة السلوتات'),\n    h('div', { style: 'overflow-x:auto' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'الفريق'), h('th', {}, 'الكابتن'), h('th', {}, ''))), h('tbody', {}, rows))));\n\n  const sched = o.scheduled.length\n    ? h('div', { class: 'card' }, h('h3', {}, '⏰ مواعيد فتح التسجيل'), ...o.scheduled.map((j) => h('div', { class: 'msg' }, new Date(j.at).toLocaleString('ar-EG') + ' — ' + chName(j.channelId))))\n    : null;\n  return [stats, scrim, actions, table, sched].filter(Boolean);\n}\n\n/* ---------------- command forms ---------------- */\nfunction fieldFor(opt) {\n  const label = h('label', { class: 'f' }, h('span', {}, opt.name, opt.required ? h('b', {}, ' *') : null, ' — ', opt.description));\n  let input; let get;\n  const g = S.guild;\n  if (opt.choices) {\n    input = h('select', {}, h('option', { value: '' }, '— اختر —'), opt.choices.map((c) => h('option', { value: c.value }, c.name)));\n    get = () => input.value || null;\n  } else if (opt.type === 4) {\n    input = h('input', { type: 'number', min: opt.min_value, max: opt.max_value });\n    get = () => (input.value === '' ? null : Number(input.value));\n  } else if (opt.type === 5) {\n    input = h('select', {}, h('option', { value: '' }, '— افتراضي —'), h('option', { value: 'true' }, 'نعم'), h('option', { value: 'false' }, 'لا'));\n    get = () => (input.value === '' ? null : input.value === 'true');\n  } else if (opt.type === 6) {\n    const list = 'dl_' + opt.name + '_' + Math.random().toString(36).slice(2, 7);\n    const dl = h('datalist', { id: list });\n    input = h('input', { type: 'text', list, placeholder: 'ابحث بالاسم أو الصق الـ ID' });\n    let t;\n    input.addEventListener('input', () => {\n      clearTimeout(t);\n      t = setTimeout(async () => {\n        if (input.value.length < 2) return;\n        try {\n          const r = await api('/api/members?guild=' + S.guildId + '&q=' + encodeURIComponent(input.value));\n          dl.replaceChildren(...r.members.map((m) => h('option', { value: m.name + ' (' + m.id + ')' })));\n        } catch (e) { /* تجاهل */ }\n      }, 300);\n    });\n    label.append(dl);\n    get = () => { const m = input.value.match(/\\d{17,20}/); return m ? m[0] : null; };\n  } else if (opt.type === 7) {\n    const types = opt.channel_types || [0, 5];\n    input = h('select', {}, h('option', { value: '' }, '— اختر روم —'), g.channels.filter((c) => types.includes(c.type)).map((c) => h('option', { value: c.id }, (c.type === 2 || c.type === 13 ? '🔊 ' : '#') + c.name)));\n    get = () => input.value || null;\n  } else if (opt.type === 8) {\n    input = h('select', {}, h('option', { value: '' }, '— اختر رول —'), g.roles.map((r) => h('option', { value: r.id }, '@' + r.name)));\n    get = () => input.value || null;\n  } else if (opt.type === 11) {\n    input = h('input', { type: 'file', accept: 'image/*' });\n    get = () => new Promise((resolve) => {\n      const f = input.files && input.files[0];\n      if (!f) return resolve(null);\n      const r = new FileReader();\n      r.onload = () => resolve({ name: f.name, type: f.type, data: String(r.result).split(',')[1] });\n      r.readAsDataURL(f);\n    });\n  } else {\n    input = h('input', { type: 'text', maxlength: opt.max_length || undefined });\n    get = () => (input.value.trim() === '' ? null : input.value);\n  }\n  label.append(input);\n  label._opt = opt; label._get = get;\n  return label;\n}\n\nfunction renderEmbed(e) {\n  return h('div', { class: 'embed', style: e.color ? 'border-color:#' + e.color.toString(16).padStart(6, '0') : '' },\n    e.author ? h('small', {}, pretty(e.author.name)) : null,\n    e.title ? h('h4', {}, pretty(e.title)) : null,\n    e.description ? h('div', { style: 'white-space:pre-wrap' }, pretty(e.description)) : null,\n    (e.fields || []).map((f) => h('div', { class: 'fl' }, h('b', {}, pretty(f.name)), h('div', {}, pretty(f.value)))),\n    e.footer ? h('small', { style: 'display:block;margin-top:8px;color:var(--mute)' }, pretty(e.footer.text)) : null);\n}\n\nfunction renderCommand(cmd) {\n  const subs = (cmd.options || []).filter((o) => o.type === 1);\n  const fields = h('div', { class: 'fields' });\n  const out = h('div', { class: 'out' });\n  let subSel = null; let current = [];\n\n  const build = () => {\n    const opts = subs.length ? (subs.find((s) => s.name === subSel.value) || { options: [] }).options || [] : cmd.options || [];\n    current = opts.map(fieldFor);\n    fields.replaceChildren(...current);\n  };\n  if (subs.length) {\n    subSel = h('select', { onchange: build }, subs.map((s) => h('option', { value: s.name }, s.name + ' — ' + s.description)));\n  }\n\n  const run = async (btn) => {\n    out.replaceChildren();\n    const options = {}; const files = {};\n    for (const f of current) {\n      const v = await f._get();\n      if (f._opt.type === 11) { if (v) files[f._opt.name] = v; continue; }\n      if (v !== null && v !== undefined) options[f._opt.name] = v;\n      else if (f._opt.required) { out.append(h('div', { class: 'msg e' }, 'الحقل \"' + f._opt.name + '\" مطلوب')); return; }\n    }\n    btn.disabled = true;\n    try {\n      const r = await api('/api/run', { method: 'POST', body: { guild: S.guildId, command: cmd.name, sub: subSel ? subSel.value : null, options, files, channel: S.ctx } });\n      if (!r.outputs.length) out.append(h('div', { class: 'msg' }, '✅ تم التنفيذ'));\n      for (const o of r.outputs) {\n        if (o.content) out.append(h('div', { class: 'msg' }, pretty(o.content)));\n        for (const e of o.embeds || []) out.append(renderEmbed(e));\n      }\n      if (S.page === 'overview') await loadGuild();\n    } catch (e) { out.append(h('div', { class: 'msg e' }, '❌ ' + e.message)); }\n    btn.disabled = false;\n  };\n  const btn = h('button', { class: 'btn', onclick: () => run(btn) }, '▶ تنفيذ');\n  build();\n  return h('details', { class: 'card cmd' }, h('summary', {}, h('span', { class: 'name' }, '/' + cmd.name), h('span', { class: 'desc' }, cmd.description)),\n    subSel ? h('div', { class: 'row' }, subSel) : null, fields, h('div', { class: 'row' }, btn), out);\n}\n\nwindow.__dash = { fieldFor, renderCommand, pretty, S, h };\nif (S.key) boot().catch(() => renderLogin()); else renderLogin();\n</script>\n</body>\n</html>\n";

// ======================= لوحة التحكم (Dashboard) =======================
const http = require('http');
const crypto = require('crypto');

let dashboardStarted = false;

function getDashboardPassword() {
  if (process.env.DASHBOARD_PASSWORD) return process.env.DASHBOARD_PASSWORD;
  const file = path.join(DATA_DIR, 'dashboard_password.txt');
  try {
    const saved = fs.readFileSync(file, 'utf8').trim();
    if (saved) return saved;
  } catch {
    // لسه مفيش باسورد محفوظ
  }
  const generated = crypto.randomBytes(9).toString('base64url');
  fs.writeFileSync(file, generated);
  return generated;
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readBody(req, limit = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('الطلب كبير جدًا'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function dashboardState() {
  return {
    bot: {
      tag: client.user ? client.user.tag : '—',
      avatar: client.user && client.user.displayAvatarURL ? client.user.displayAvatarURL({ extension: 'png', size: 64 }) : null,
      ping: Math.round(client.ws.ping),
      uptime: Math.round(process.uptime()),
    },
    guilds: [...client.guilds.cache.values()].map((g) => ({ id: g.id, name: g.name, members: g.memberCount })),
    commands,
  };
}

function dashboardGuild(guildId) {
  const guild = client.guilds.cache.get(guildId);
  if (!guild) throw new Error('السيرفر مش موجود');
  const d = guildData(guild.id);

  const channels = [...guild.channels.cache.values()]
    .filter(
      (c) =>
        c.type === ChannelType.GuildText ||
        c.type === ChannelType.GuildAnnouncement ||
        c.type === ChannelType.GuildVoice ||
        c.type === ChannelType.GuildStageVoice
    )
    .sort((a, b) => (a.rawPosition || 0) - (b.rawPosition || 0))
    .map((c) => ({ id: c.id, name: c.name, type: c.type }));
  const roles = [...guild.roles.cache.values()]
    .filter((r) => r.id !== guild.id)
    .sort((a, b) => b.position - a.position)
    .map((r) => ({ id: r.id, name: r.name }));

  const max = slotMax(d);
  const slots = [];
  for (let n = 1; n <= max; n++) {
    const t = d.slots[n - 1];
    const member = t && t.captainId ? guild.members.cache.get(t.captainId) : null;
    slots.push({
      slot: n,
      team: t ? t.team : null,
      captain: t && t.captainId ? (member ? member.displayName : t.captainId) : null,
      kind: t ? slotKind(d, t) : null,
      logo: t && t.emojiId ? `https://cdn.discordapp.com/emojis/${t.emojiId}.png?size=48` : null,
    });
  }

  const st = latestScrim(guild.id);
  return {
    channels,
    roles,
    overview: {
      members: guild.memberCount,
      setup: d.slotSetup ? { channelId: d.slotSetup.channelId, closed: !!d.slotSetup.closed } : null,
      filled: d.slots.filter(Boolean).length,
      waiting: d.waitlist.length,
      capacity: max - 1,
      slots,
      scheduled: d.scheduled.map((j) => ({ at: j.at, channelId: j.channelId })),
      warnings: Object.values(d.warnings).reduce((a, w) => a + w.length, 0),
      tempRoles: d.tempRoles.length,
      scrim: st
        ? { room: st.data.room, map: st.data.mapName, left: Math.max(0, Math.ceil((st.endTime - Date.now()) / 1000)) }
        : null,
    },
  };
}

async function dashboardMembers(guildId, query) {
  const guild = client.guilds.cache.get(guildId);
  const q = String(query || '').trim();
  if (!guild || q.length < 2) return [];
  let list = [];
  if (/^\d{17,20}$/.test(q)) {
    const m = await guild.members.fetch(q).catch(() => null);
    list = m ? [m] : [];
  } else {
    const found = await guild.members.search({ query: q, limit: 10 }).catch(() => null);
    list = found ? [...found.values()] : [];
  }
  return list.map((m) => ({ id: m.id, name: m.displayName }));
}

// بينفّذ أي أمر من اللوحة بنفس كود الأوامر (من غير تكرار)
async function runCommandFromDashboard(body) {
  const guild = client.guilds.cache.get(body.guild);
  if (!guild) throw new Error('السيرفر مش موجود');
  const def = commands.find((c) => c.name === body.command);
  const handler = handlers[body.command];
  if (!def || !handler) throw new Error('الأمر مش موجود');

  const subs = (def.options || []).filter((o) => o.type === 1);
  const sub = subs.length ? subs.find((o) => o.name === body.sub) : null;
  if (subs.length && !sub) throw new Error('اختار الأمر الفرعي');
  const optDefs = sub ? sub.options || [] : def.options || [];

  const raw = body.options || {};
  const files = body.files || {};
  const values = {};
  const idOf = (v) => {
    const m = String(v).match(/\d{17,20}/);
    return m ? m[0] : null;
  };

  for (const o of optDefs) {
    if (o.type === 11) {
      const f = files[o.name];
      if (!f) {
        if (o.required) throw new Error(`الحقل ${o.name} مطلوب`);
        continue;
      }
      values[o.name] = {
        url: `data:${f.type || 'application/octet-stream'};base64,${f.data}`,
        contentType: f.type,
        name: f.name,
        size: Buffer.from(String(f.data || ''), 'base64').length,
      };
      continue;
    }

    const v = raw[o.name];
    if (v === undefined || v === null || v === '') {
      if (o.required) throw new Error(`الحقل ${o.name} مطلوب`);
      continue;
    }
    if (o.type === 3) values[o.name] = String(v);
    else if (o.type === 4) {
      const n = Number(v);
      if (!Number.isInteger(n)) throw new Error(`الحقل ${o.name} لازم يكون رقم`);
      if (o.min_value !== undefined && n < o.min_value) throw new Error(`${o.name} أقل من ${o.min_value}`);
      if (o.max_value !== undefined && n > o.max_value) throw new Error(`${o.name} أكبر من ${o.max_value}`);
      values[o.name] = n;
    } else if (o.type === 5) values[o.name] = v === true || v === 'true';
    else if (o.type === 6) {
      const id = idOf(v);
      const user = id ? await client.users.fetch(id).catch(() => null) : null;
      if (!user) throw new Error(`العضو في ${o.name} مش موجود`);
      values[o.name] = user;
    } else if (o.type === 7) {
      const id = idOf(v);
      const ch = id ? await guild.channels.fetch(id).catch(() => null) : null;
      if (!ch) throw new Error(`الروم في ${o.name} مش موجود`);
      values[o.name] = ch;
    } else if (o.type === 8) {
      const id = idOf(v);
      const role = id ? guild.roles.cache.get(id) : null;
      if (!role) throw new Error(`الرول في ${o.name} مش موجود`);
      values[o.name] = role;
    }
    if (o.choices && !o.choices.some((c) => String(c.value) === String(values[o.name]))) {
      throw new Error(`قيمة ${o.name} غير صحيحة`);
    }
  }

  const owner = await guild.fetchOwner();
  const ctx = body.channel ? await guild.channels.fetch(body.channel).catch(() => null) : null;
  const channel = ctx || guild.channels.cache.find((c) => c.type === ChannelType.GuildText) || null;

  const outputs = [];
  const fmt = (p) =>
    typeof p === 'string'
      ? { content: p, embeds: [] }
      : { content: p.content || '', embeds: (p.embeds || []).map((e) => (e && typeof e.toJSON === 'function' ? e.toJSON() : e)) };
  const take = (name, required) => {
    const v = values[name] !== undefined ? values[name] : null;
    if (v === null && required) throw new Error(`الحقل ${name} مطلوب`);
    return v;
  };
  const i = {
    guild,
    client,
    commandName: def.name,
    channel,
    channelId: channel ? channel.id : null,
    user: owner.user,
    member: owner,
    deferred: true,
    replied: false,
    fromDashboard: true,
    options: {
      getSubcommand: () => (sub ? sub.name : null),
      getString: take,
      getInteger: take,
      getBoolean: take,
      getUser: take,
      getChannel: take,
      getRole: take,
      getAttachment: take,
    },
    deferReply: async () => {},
    editReply: async (p) => {
      outputs.push(fmt(p));
    },
    reply: async (p) => {
      outputs.push(fmt(p));
    },
    followUp: async (p) => {
      outputs.push(fmt(p));
    },
  };
  await handler(i);
  return outputs;
}

function startDashboard() {
  if (dashboardStarted) return;
  dashboardStarted = true;
  const password = getDashboardPassword();
  const port = Number(process.env.PORT || process.env.DASHBOARD_PORT) || 3000;
  const host = process.env.DASHBOARD_HOST || '0.0.0.0';

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(DASHBOARD_HTML);
      }
      if (!url.pathname.startsWith('/api/')) {
        res.writeHead(404);
        return res.end('Not found');
      }
      if (!safeEqual(req.headers['x-dashboard-key'] || '', password)) {
        await new Promise((r) => setTimeout(r, 400)); // تبطيء المحاولات الغلط
        return sendJson(res, 401, { error: 'unauthorized' });
      }

      if (req.method === 'GET' && url.pathname === '/api/state') return sendJson(res, 200, dashboardState());
      if (req.method === 'GET' && url.pathname === '/api/guild') return sendJson(res, 200, dashboardGuild(url.searchParams.get('id')));
      if (req.method === 'GET' && url.pathname === '/api/members') {
        return sendJson(res, 200, { members: await dashboardMembers(url.searchParams.get('guild'), url.searchParams.get('q')) });
      }
      if (req.method === 'POST' && url.pathname === '/api/run') {
        const body = JSON.parse((await readBody(req)) || '{}');
        try {
          return sendJson(res, 200, { ok: true, outputs: await runCommandFromDashboard(body) });
        } catch (err) {
          console.error(`❌ خطأ في الأمر /${body.command} (اللوحة):`, err);
          const msg = err.code === 50013 ? 'البوت ناقصه صلاحية، أو رتبته أقل من اللي بتتعامل معاه.' : String(err.message || err);
          return sendJson(res, 400, { error: msg });
        }
      }
      return sendJson(res, 404, { error: 'not found' });
    } catch (e) {
      return sendJson(res, 500, { error: String(e.message || e) });
    }
  });

  server.on('error', (e) => console.error('❌ تعذر تشغيل لوحة التحكم:', e.message));
  server.listen(port, host, () => {
    console.log(`🌐 لوحة التحكم: http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
    console.log(`🔑 باسورد اللوحة: ${password}`);
  });
}

client.login(CONFIG.TOKEN);
