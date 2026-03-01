require("dotenv").config();
const fs = require("fs");
const path = require("path");

const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  Colors,
  PermissionFlagsBits,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require("discord.js");

const config = require("./config");

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
});

// ===================== ABSENCES (DB) =====================
const ABS_DB_PATH = path.join(__dirname, "absences.json");

function loadAbsences() {
  try {
    if (!fs.existsSync(ABS_DB_PATH)) return {};
    return JSON.parse(fs.readFileSync(ABS_DB_PATH, "utf8"));
  } catch {
    return {};
  }
}
function saveAbsences(db) {
  try {
    fs.writeFileSync(ABS_DB_PATH, JSON.stringify(db, null, 2), "utf8");
  } catch {}
}
let absDb = loadAbsences(); // { [userId]: { messageId, channelId, startTs, endTs, matricule, secteur, raison, lastEditTs } }

// ===================== GAV (DB) =====================
const GAV_DB_PATH = path.join(__dirname, "gavs.json");

function loadGavs() {
  try {
    if (!fs.existsSync(GAV_DB_PATH)) return {};
    return JSON.parse(fs.readFileSync(GAV_DB_PATH, "utf8"));
  } catch {
    return {};
  }
}
function saveGavs(db) {
  try {
    fs.writeFileSync(GAV_DB_PATH, JSON.stringify(db, null, 2), "utf8");
  } catch {}
}
let gavDb = loadGavs(); // { [gavId]: {...} }

// ===================== GAV OUBLIS (DB) =====================
const GAV_FORGET_DB_PATH = path.join(__dirname, "gav_oublis.json");

function loadGavForgets() {
  try {
    if (!fs.existsSync(GAV_FORGET_DB_PATH)) return {};
    return JSON.parse(fs.readFileSync(GAV_FORGET_DB_PATH, "utf8"));
  } catch {
    return {};
  }
}
function saveGavForgets(db) {
  try {
    fs.writeFileSync(GAV_FORGET_DB_PATH, JSON.stringify(db, null, 2), "utf8");
  } catch {}
}
// { [userId]: { count: number, lastTs: number } }
let gavForgetDb = loadGavForgets();

// ===================== STAFF LIST (DB) =====================
const STAFF_LIST_DB_PATH = path.join(__dirname, "staff_list.json");

function loadStaffList() {
  try {
    if (!fs.existsSync(STAFF_LIST_DB_PATH)) return {};
    return JSON.parse(fs.readFileSync(STAFF_LIST_DB_PATH, "utf8"));
  } catch {
    return {};
  }
}
function saveStaffList(db) {
  try {
    fs.writeFileSync(STAFF_LIST_DB_PATH, JSON.stringify(db, null, 2), "utf8");
  } catch {}
}
// { messageId, channelId }
let staffListDb = loadStaffList();

// ===================== HELPERS =====================
function formatNowFR() {
  const now = new Date();
  return (
    now.toLocaleDateString("fr-FR") +
    " " +
    now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
  );
}

// Parse "08/02/2026" or "08/02/2026 17:30"
function parseFRDate(input, endOfDay = false) {
  const s = (input || "").trim();
  const m = s.match(
    /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+(\d{1,2})[:h](\d{2}))?$/i
  );
  if (!m) return null;

  const dd = Number(m[1]);
  const mm = Number(m[2]);
  const yyyy = Number(m[3]);

  let hh = m[4] != null ? Number(m[4]) : endOfDay ? 23 : 0;
  let min = m[5] != null ? Number(m[5]) : endOfDay ? 59 : 0;

  const d = new Date(yyyy, mm - 1, dd, hh, min, 0, 0);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function canReviewGrade(member) {
  const list = config.reviewerRoleIds ?? [];
  return list.some((id) => member.roles.cache.has(id));
}

function isGradeRole(roleId) {
  return Array.isArray(config.gradeRoleIds) && config.gradeRoleIds.includes(roleId);
}

async function sendLog(guild, embed) {
  const chId = config.logChannelId;
  if (!chId) return;
  const ch = await guild.channels.fetch(chId).catch(() => null);
  if (!ch) return;
  await ch.send({ embeds: [embed] }).catch(() => null);
}

function canSanction(member) {
  const list = config.sanctionAllowedRoleIds ?? [];
  return list.some((id) => member.roles.cache.has(id));
}

async function sendSanctionLog(guild, embed) {
  const chId = config.sanctionLogChannelId;
  if (!chId) return;
  const ch = await guild.channels.fetch(chId).catch(() => null);
  if (!ch) return;
  await ch.send({ embeds: [embed] }).catch(() => null);
}

function getGradeLabel(member) {
  const gradeIds = Array.isArray(config.gradeRoleIds) ? config.gradeRoleIds : [];
  const gradeRole = member.roles.cache
    .filter((r) => gradeIds.includes(r.id))
    .sort((a, b) => b.position - a.position)[0];
  if (gradeRole) return gradeRole.name;
  return member.roles.highest?.name ?? "—";
}

// ===================== GAV HELPERS =====================
function formatTimeFR(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function makeGavEmbed(entry, avatarUrl) {
  const startLabel = formatTimeFR(entry.startTs);
  const endLabel = entry.endTs
    ? `${formatTimeFR(entry.endTs)} (${entry.endedBy === "manual" ? "Manuelle" : "Auto"})`
    : "En cours…";

  return new EmbedBuilder()
    .setColor("#F59E0B")
    .setTitle("📝 Garde à Vue enregistrée")
    .setThumbnail(avatarUrl || null)
    .addFields(
      { name: "Nom effectif", value: entry.effectifName || "—", inline: true },
      { name: "Matricule", value: entry.matricule || "—", inline: true },
      { name: "Suspect", value: entry.suspect || "—", inline: false },
      { name: "Motif", value: entry.motif || "—", inline: false },
      { name: "Heure de début de GAV", value: startLabel, inline: false },
      { name: "Heure de fin de GAV", value: endLabel, inline: false }
    )
    .setFooter({ text: `GAV • ${formatNowFR()}` });
}

function canStopGav(member, ownerId) {
  if (member.id === ownerId) return true;
  return canSanction(member);
}

async function notifyGavForget(guild, entry, endedAtTs) {
  const forgetChannelId = config.gavForgetChannelId;
  if (!forgetChannelId) return;

  const ch = await guild.channels.fetch(forgetChannelId).catch(() => null);
  if (!ch) return;

  const prev = gavForgetDb[entry.ownerId]?.count ?? 0;
  const next = prev + 1;

  gavForgetDb[entry.ownerId] = { count: next, lastTs: endedAtTs };
  saveGavForgets(gavForgetDb);

  const embed = new EmbedBuilder()
    .setColor(Colors.Red)
    .setTitle("⏰ Oubli de fin de GAV")
    .addFields(
      { name: "Effectif", value: `<@${entry.ownerId}>`, inline: true },
      { name: "Matricule", value: entry.matricule || "—", inline: true },
      { name: "Suspect", value: entry.suspect || "—", inline: false },
      { name: "Motif", value: entry.motif || "—", inline: false },
      { name: "Début GAV", value: formatTimeFR(entry.startTs), inline: true },
      { name: "Fin auto", value: formatTimeFR(endedAtTs), inline: true },
      { name: "Nombre d'oublis", value: String(next), inline: false }
    )
    .setFooter({ text: `Oubli GAV • ${formatNowFR()}` });

  await ch.send({ content: `<@${entry.ownerId}>`, embeds: [embed] }).catch(() => null);
}

// ===================== STAFF LIST HELPERS =====================
function memberLine(m) {
  const name = m.displayName || m.user.username;
  return `${m} \`${name}\``;
}

async function buildStaffListEmbed(guild) {
  const rolesCfg = Array.isArray(config.staffListRoles) ? config.staffListRoles : [];

  await guild.members.fetch().catch(() => null);

  const embed = new EmbedBuilder()
    .setColor("#2B2D31")
    .setTitle("📋 Liste des effectifs")
    .setDescription("Mise à jour automatique des membres par unité.")
    .setThumbnail(guild.iconURL({ size: 256 }))
    .setFooter({ text: `Dernière mise à jour : ${formatNowFR()}` });

  if (!rolesCfg.length) {
    embed.addFields({
      name: "Configuration manquante",
      value: "Ajoute tes rôles dans `config.staffListRoles` pour afficher la liste.",
      inline: false,
    });
    return embed;
  }

  const sections = [];
  const sectionMap = new Map();

  for (const r of rolesCfg) {
    if (!r?.roleId) continue;
    const sec = r.section || "—";
    if (!sectionMap.has(sec)) {
      sectionMap.set(sec, []);
      sections.push(sec);
    }
    sectionMap.get(sec).push(r);
  }

  for (const sec of sections) {
    embed.addFields({ name: `**${sec}**`, value: " ", inline: false });

    for (const roleItem of sectionMap.get(sec)) {
      const role = guild.roles.cache.get(roleItem.roleId);
      if (!role) {
        embed.addFields({ name: roleItem.label, value: "_Rôle introuvable_", inline: false });
        continue;
      }

      const members = [...role.members.values()]
        .filter((m) => !m.user.bot)
        .sort((a, b) => b.roles.highest.position - a.roles.highest.position);

      const value = members.length ? members.map(memberLine).join("\n") : "_Aucun membre_";
      embed.addFields({ name: `• ${roleItem.label}`, value, inline: false });
    }
  }

  return embed;
}

async function upsertStaffListMessage(guild) {
  const channelId = config.staffListChannelId;
  if (!channelId || channelId === "ID_SALON_LISTE_EFFECTIFS") return;

  const ch = await guild.channels.fetch(channelId).catch(() => null);
  if (!ch) return;

  const embed = await buildStaffListEmbed(guild);

  if (staffListDb?.messageId && staffListDb?.channelId) {
    const oldCh = await guild.channels.fetch(staffListDb.channelId).catch(() => null);
    const oldMsg = oldCh ? await oldCh.messages.fetch(staffListDb.messageId).catch(() => null) : null;

    if (oldMsg) {
      await oldMsg.edit({ embeds: [embed] }).catch(() => null);
      return;
    }
  }

  const msg = await ch.send({ embeds: [embed] }).catch(() => null);
  if (!msg) return;

  staffListDb = { messageId: msg.id, channelId: msg.channelId };
  saveStaffList(staffListDb);
}

async function processStaffListAutoUpdate() {
  const guild = client.guilds.cache.get(process.env.GUILD_ID) || client.guilds.cache.first();
  if (!guild) return;
  await upsertStaffListMessage(guild);
}

// ===================== COMMAND REGISTER =====================
async function registerCommands() {
  const cmdGrade = new SlashCommandBuilder()
    .setName("demande-de-grade")
    .setDescription("Créer une demande de grade")
    .addUserOption((o) => o.setName("membre").setDescription("Membre concerné").setRequired(true))
    .addRoleOption((o) => o.setName("role").setDescription("Rôle demandé").setRequired(true))
    .addStringOption((o) => o.setName("raison").setDescription("Raison").setRequired(true));

  const cmdRenfort = new SlashCommandBuilder()
    .setName("demande-de-renfort")
    .setDescription("Créer une demande de renfort")
    .addUserOption((o) => o.setName("requerant").setDescription("Membre requérant").setRequired(true))
    .addStringOption((o) =>
      o.setName("date").setDescription("Date (ex: 20 Janvier 2026)").setRequired(true).setMaxLength(40)
    )
    .addIntegerOption((o) =>
      o.setName("agents").setDescription("Effectifs sur place").setRequired(true).setMinValue(0).setMaxValue(999)
    )
    .addIntegerOption((o) =>
      o.setName("pax").setDescription("PAX sur place").setRequired(true).setMinValue(0).setMaxValue(999)
    );

  const cmdSanction = new SlashCommandBuilder()
    .setName("bcso-sanction")
    .setDescription("Émettre une sanction (Supervisor/Executive)")
    .addUserOption((o) => o.setName("sanctionne").setDescription("Membre sanctionné").setRequired(true))
    .addStringOption((o) =>
      o.setName("date").setDescription("Date (ex: 8 Février 2026)").setRequired(true).setMaxLength(40)
    )
    .addStringOption((o) =>
      o
        .setName("type")
        .setDescription("Type de sanction")
        .setRequired(true)
        .addChoices(
          { name: "Avertissement", value: "avert" },
          { name: "Blâme I", value: "blame1" },
          { name: "Blâme II", value: "blame2" },
          { name: "Suspendue", value: "suspendue" }
        )
    )
    .addStringOption((o) => o.setName("raison").setDescription("Raison détaillée").setRequired(true).setMaxLength(1800));

  const cmdLicenciement = new SlashCommandBuilder()
    .setName("licenciement")
    .setDescription("Retire tous les rôles d'un membre et le met Citoyens (Supervisor/Executive)")
    .addUserOption((o) => o.setName("membre").setDescription("Membre à licencier").setRequired(true))
    .addStringOption((o) => o.setName("raison").setDescription("Raison (optionnel)").setRequired(false).setMaxLength(600));

  const cmdDepotSaisis = new SlashCommandBuilder()
    .setName("depot-saisis")
    .setDescription("Rapport de dépôt de saisie")
    .addStringOption((o) => o.setName("date").setDescription("Date (ex: Samedi 7 Février)").setRequired(true).setMaxLength(40))
    .addStringOption((o) => o.setName("heure").setDescription("Heure (ex: 18h10)").setRequired(true).setMaxLength(10))
    .addStringOption((o) => o.setName("effectif").setDescription("Effectif (ex: Siento Hollister (104))").setRequired(true).setMaxLength(80))
    .addStringOption((o) => o.setName("suspect").setDescription("Suspect").setRequired(true).setMaxLength(80))
    .addStringOption((o) => o.setName("objets").setDescription("Objets saisis").setRequired(true).setMaxLength(300))
    .addStringOption((o) => o.setName("raison").setDescription("Raison").setRequired(true).setMaxLength(600));

  const cmdRetraitSaisis = new SlashCommandBuilder()
    .setName("retrait-saisis")
    .setDescription("Rapport de retrait de saisie")
    .addStringOption((o) => o.setName("date").setDescription("Date (ex: Jeudi 5 Février)").setRequired(true).setMaxLength(40))
    .addStringOption((o) => o.setName("heure").setDescription("Heure (ex: 16h50)").setRequired(true).setMaxLength(10))
    .addStringOption((o) => o.setName("effectif").setDescription("Effectif").setRequired(true).setMaxLength(80))
    .addStringOption((o) => o.setName("objets").setDescription("Objets retirés").setRequired(true).setMaxLength(300))
    .addStringOption((o) => o.setName("motif").setDescription("Motif du retrait").setRequired(true).setMaxLength(600));

  const cmdAbsences = new SlashCommandBuilder()
    .setName("absences")
    .setDescription("Déclarer une absence")
    .addStringOption((o) => o.setName("matricule").setDescription("Ex: 116 | Nom Prénom").setRequired(true).setMaxLength(60))
    .addStringOption((o) => o.setName("secteur").setDescription("Ex: Red Hills").setRequired(true).setMaxLength(40))
    .addStringOption((o) =>
      o.setName("depart").setDescription("Date départ (ex: 08/02/2026 ou 08/02/2026 17:30)").setRequired(true).setMaxLength(30)
    )
    .addStringOption((o) =>
      o.setName("retour").setDescription("Date retour (ex: 11/02/2026 ou 11/02/2026 18:00)").setRequired(true).setMaxLength(30)
    )
    .addStringOption((o) => o.setName("raison").setDescription("Raison").setRequired(true).setMaxLength(800));

  const cmdGav = new SlashCommandBuilder()
    .setName("gav")
    .setDescription("Démarrer une Garde à Vue (auto-fin 30 minutes)")
    .addStringOption((o) => o.setName("nom_effectif").setDescription("Nom de l'effectif").setRequired(true).setMaxLength(60))
    .addStringOption((o) => o.setName("matricule").setDescription("Matricule").setRequired(true).setMaxLength(10))
    .addStringOption((o) => o.setName("suspect").setDescription("Suspect").setRequired(true).setMaxLength(80))
    .addStringOption((o) => o.setName("motif").setDescription("Motif").setRequired(true).setMaxLength(600));

  const cmdStaffList = new SlashCommandBuilder()
    .setName("liste-effectifs")
    .setDescription("Créer / mettre à jour la liste des effectifs (auto-update)");

  const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);

  await rest.put(
    Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
    {
      body: [
        cmdGrade.toJSON(),
        cmdRenfort.toJSON(),
        cmdSanction.toJSON(),
        cmdLicenciement.toJSON(),
        cmdDepotSaisis.toJSON(),
        cmdRetraitSaisis.toJSON(),
        cmdAbsences.toJSON(),
        cmdGav.toJSON(),
        cmdStaffList.toJSON(),
      ],
    }
  );

  console.log("✅ Commandes enregistrées");
}

// ===================== AUTO REMOVE ABSENT ROLE =====================
async function processAbsenceExpirations() {
  const now = Date.now();
  const guild = client.guilds.cache.get(process.env.GUILD_ID) || client.guilds.cache.first();
  if (!guild) return;

  const absentRole = guild.roles.cache.get(config.absentRoleId);
  if (!absentRole) return;

  const botMember = await guild.members.fetchMe().catch(() => null);
  if (!botMember) return;

  for (const userId of Object.keys(absDb)) {
    const entry = absDb[userId];
    if (!entry?.endTs) continue;
    if (entry.endTs > now) continue;

    const member = await guild.members.fetch(userId).catch(() => null);
    if (member && member.roles.cache.has(absentRole.id)) {
      if (absentRole.position < botMember.roles.highest.position) {
        await member.roles.remove(absentRole).catch(() => null);
      }
    }

    delete absDb[userId];
    saveAbsences(absDb);
  }
}

// ===================== AUTO FINISH GAV =====================
async function processGavExpirations() {
  const now = Date.now();
  const guild = client.guilds.cache.get(process.env.GUILD_ID) || client.guilds.cache.first();
  if (!guild) return;

  const keys = Object.keys(gavDb);
  if (!keys.length) return;

  for (const gavId of keys) {
    const entry = gavDb[gavId];
    if (!entry?.startTs) continue;
    if (entry.endTs) continue;

    const shouldEndAt = entry.startTs + 30 * 60 * 1000;
    if (shouldEndAt > now) continue;

    await notifyGavForget(guild, entry, now).catch(() => null);

    const ch = await guild.channels.fetch(entry.channelId).catch(() => null);
    const msg = ch ? await ch.messages.fetch(entry.messageId).catch(() => null) : null;

    const ended = { ...entry, endTs: now, endedBy: "auto" };
    const ownerAvatar =
      (await guild.members.fetch(entry.ownerId).catch(() => null))?.user?.displayAvatarURL({ size: 256 }) || null;

    const embed = makeGavEmbed(ended, ownerAvatar);

    const disabledRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`gav_stop_${gavId}`)
        .setLabel("🛑 Arrêter la GAV")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(true)
    );

    if (msg) await msg.edit({ embeds: [embed], components: [disabledRow] }).catch(() => null);

    delete gavDb[gavId];
    saveGavs(gavDb);
  }
}

// ===================== TIMERS =====================
setInterval(() => {
  processAbsenceExpirations().catch(() => null);
  processGavExpirations().catch(() => null);
}, 60 * 1000);

// staff list auto update interval (minutes)
const staffMinutes = Number(config.staffListUpdateMinutes ?? 10);
if (Number.isFinite(staffMinutes) && staffMinutes > 0) {
  setInterval(() => {
    processStaffListAutoUpdate().catch(() => null);
  }, staffMinutes * 60 * 1000);
}

// ===================== INTERACTIONS =====================
client.on("interactionCreate", async (interaction) => {
  try {
    // ============ /liste-effectifs ============
    if (interaction.isChatInputCommand() && interaction.commandName === "liste-effectifs") {
      const guild = interaction.guild;
      if (!guild) return interaction.reply({ content: "❌ Guild introuvable.", ephemeral: true });

      await upsertStaffListMessage(guild);
      return interaction.reply({ content: "✅ Liste des effectifs mise à jour.", ephemeral: true });
    }

    // ============ /demande-de-grade ============
    if (interaction.isChatInputCommand() && interaction.commandName === "demande-de-grade") {
      if (config.requestsChannelId && interaction.channelId !== config.requestsChannelId) {
        return interaction.reply({ content: `❌ Utilise cette commande dans <#${config.requestsChannelId}>`, ephemeral: true });
      }

      const membre = interaction.options.getUser("membre");
      const role = interaction.options.getRole("role");
      const raison = interaction.options.getString("raison");

      const embed = new EmbedBuilder()
        .setTitle("📋 Demande de Grade")
        .setColor(Colors.Blurple)
        .addFields(
          { name: "👤 Membre", value: `${membre}`, inline: true },
          { name: "🏷 Rôle demandé", value: `${role}`, inline: true },
          { name: "📝 Raison", value: raison, inline: false },
          { name: "📌 Statut", value: "⏳ En attente", inline: false }
        )
        .setTimestamp();

      const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`grade_accept_${membre.id}_${role.id}`).setLabel("Accepter").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`grade_refuse_${membre.id}_${role.id}`).setLabel("Refuser").setStyle(ButtonStyle.Danger)
      );

      await interaction.channel.send({ embeds: [embed], components: [buttons] });
      return interaction.reply({ content: "✅ Demande envoyée.", ephemeral: true });
    }

    // ============ /demande-de-renfort ============
    if (interaction.isChatInputCommand() && interaction.commandName === "demande-de-renfort") {
      if (config.renfortChannelId && interaction.channelId !== config.renfortChannelId) {
        return interaction.reply({ content: `❌ Utilise cette commande dans <#${config.renfortChannelId}>`, ephemeral: true });
      }

      const requerant = interaction.options.getUser("requerant");
      const dateInput = interaction.options.getString("date");
      const agents = interaction.options.getInteger("agents");
      const pax = interaction.options.getInteger("pax");

      const pingRole = config.renfortPingRoleId ? `<@&${config.renfortPingRoleId}>` : "";

      const embed = new EmbedBuilder()
        .setColor("#2B2D31")
        .setAuthor({ name: interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
        .setTitle("🚨 Demande de Renfort")
        .setThumbnail(interaction.guild.iconURL({ size: 256 }))
        .addFields(
          { name: "📅 Date", value: dateInput, inline: true },
          { name: "🤠 Requérant", value: `<@${requerant.id}>\n\`${requerant.id}\``, inline: true },
          { name: "👮 Effectifs sur place", value: String(agents), inline: true },
          { name: "👥 PAX sur place", value: String(pax), inline: true }
        )
        .setFooter({ text: `Demande de renfort • ${formatNowFR()}` });

      const msg = await interaction.channel.send({ content: pingRole, embeds: [embed] });
      await msg.react("✅").catch(() => null);
      await msg.react("❌").catch(() => null);

      return interaction.reply({ content: "✅ Demande envoyée.", ephemeral: true });
    }

    // ============ /bcso-sanction ============
    if (interaction.isChatInputCommand() && interaction.commandName === "bcso-sanction") {
      if (config.sanctionChannelId && interaction.channelId !== config.sanctionChannelId) {
        return interaction.reply({ content: `❌ Utilise cette commande dans <#${config.sanctionChannelId}>`, ephemeral: true });
      }

      const staff = await interaction.guild.members.fetch(interaction.user.id);
      if (!canSanction(staff)) {
        return interaction.reply({ content: "❌ Tu n’as pas la permission d’émettre une sanction.", ephemeral: true });
      }

      const sanctionedUser = interaction.options.getUser("sanctionne");
      const dateInput = interaction.options.getString("date");
      const type = interaction.options.getString("type");
      const reason = interaction.options.getString("raison");

      const sanctionedMember = await interaction.guild.members.fetch(sanctionedUser.id).catch(() => null);
      if (!sanctionedMember) {
        return interaction.reply({ content: "❌ Membre sanctionné introuvable.", ephemeral: true });
      }

      const sanctionRoleId = config.sanctionRoleIds?.[type];
      const sanctionRole = sanctionRoleId ? interaction.guild.roles.cache.get(sanctionRoleId) : null;
      if (!sanctionRole) {
        return interaction.reply({ content: "❌ Rôle de sanction introuvable (config).", ephemeral: true });
      }

      const botMember = await interaction.guild.members.fetchMe();
      if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
        return interaction.reply({ content: "❌ Je n’ai pas la permission **Gérer les rôles**.", ephemeral: true });
      }
      if (sanctionRole.position >= botMember.roles.highest.position) {
        return interaction.reply({ content: `❌ Je ne peux pas attribuer ${sanctionRole} (hiérarchie).`, ephemeral: true });
      }

      await sanctionedMember.roles.add(sanctionRole);

      const requesterGrade = getGradeLabel(staff);
      const sanctionedGrade = getGradeLabel(sanctionedMember);

      const typeLabel =
        type === "avert" ? "Avertissement" :
        type === "blame1" ? "Blâme I" :
        type === "blame2" ? "Blâme II" :
        "Suspendue";

      const embed = new EmbedBuilder()
        .setColor("#2B2D31")
        .setAuthor({ name: interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
        .setTitle("⚖️ Notification de Sanction")
        .setThumbnail(interaction.guild.iconURL({ size: 256 }))
        .addFields(
          { name: "📅 Date", value: dateInput, inline: true },
          { name: "👤 Requérant", value: `<@${interaction.user.id}>\nGrade : ${requesterGrade}`, inline: true },
          { name: "👨‍⚖️ Sanctionné", value: `<@${sanctionedUser.id}>\nGrade : ${sanctionedGrade}`, inline: true },
          { name: "🚩 Sanction", value: typeLabel, inline: false },
          { name: "🧾 Raison", value: reason, inline: false }
        )
        .setFooter({ text: `Sanction émise par le Internal Affairs Bureau • ${formatNowFR()}` });

      await interaction.channel.send({ embeds: [embed] });

      const logEmbed = new EmbedBuilder()
        .setTitle("📌 Log Sanction")
        .setColor(Colors.Blurple)
        .addFields(
          { name: "Requérant", value: `<@${interaction.user.id}>`, inline: true },
          { name: "Sanctionné", value: `<@${sanctionedUser.id}>`, inline: true },
          { name: "Sanction", value: `${typeLabel} (${sanctionRole})`, inline: false }
        )
        .setTimestamp();

      await sendSanctionLog(interaction.guild, logEmbed);

      return interaction.reply({ content: `✅ Sanction envoyée et rôle **${sanctionRole.name}** attribué.`, ephemeral: true });
    }

    // ============ /licenciement ============
    if (interaction.isChatInputCommand() && interaction.commandName === "licenciement") {
      const staff = await interaction.guild.members.fetch(interaction.user.id);
      if (!canSanction(staff)) {
        return interaction.reply({ content: "❌ Tu n’as pas la permission d’utiliser /licenciement.", ephemeral: true });
      }

      const targetUser = interaction.options.getUser("membre");
      const reason = interaction.options.getString("raison") || "—";

      const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      if (!targetMember) return interaction.reply({ content: "❌ Membre introuvable.", ephemeral: true });

      const citizenRole = interaction.guild.roles.cache.get(config.citizenRoleId);
      if (!citizenRole) return interaction.reply({ content: "❌ Rôle Citoyens introuvable (config).", ephemeral: true });

      const botMember = await interaction.guild.members.fetchMe();
      if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
        return interaction.reply({ content: "❌ Je n’ai pas la permission **Gérer les rôles**.", ephemeral: true });
      }
      if (citizenRole.position >= botMember.roles.highest.position) {
        return interaction.reply({ content: `❌ Je ne peux pas attribuer ${citizenRole} (hiérarchie).`, ephemeral: true });
      }

      const rolesToRemove = targetMember.roles.cache
        .filter((r) => r.id !== interaction.guild.id)
        .filter((r) => !r.managed)
        .filter((r) => r.position < botMember.roles.highest.position)
        .map((r) => r.id)
        .filter((id) => id !== citizenRole.id);

      if (rolesToRemove.length) await targetMember.roles.remove(rolesToRemove).catch(() => null);
      await targetMember.roles.add(citizenRole).catch(() => null);

      const embed = new EmbedBuilder()
        .setColor(Colors.Red)
        .setTitle("📄 Licenciement")
        .addFields(
          { name: "Membre", value: `<@${targetUser.id}>`, inline: true },
          { name: "Effectué par", value: `<@${interaction.user.id}>`, inline: true },
          { name: "Raison", value: reason, inline: false }
        )
        .setFooter({ text: `Licenciement • ${formatNowFR()}` });

      await sendSanctionLog(interaction.guild, embed);

      return interaction.reply({ content: `✅ <@${targetUser.id}> a été licencié et mis **Citoyens**.`, ephemeral: true });
    }

    // ============ /depot-saisis ============
    if (interaction.isChatInputCommand() && interaction.commandName === "depot-saisis") {
      if (config.depotSaisisChannelId && interaction.channelId !== config.depotSaisisChannelId) {
        return interaction.reply({ content: `❌ Utilise cette commande dans <#${config.depotSaisisChannelId}>`, ephemeral: true });
      }

      const date = interaction.options.getString("date");
      const heure = interaction.options.getString("heure");
      const effectif = interaction.options.getString("effectif");
      const suspect = interaction.options.getString("suspect");
      const objets = interaction.options.getString("objets");
      const raison = interaction.options.getString("raison");

      const embed = new EmbedBuilder()
        .setColor("#3B82F6")
        .setTitle("📦 Rapport de Dépôt de Saisie")
        .addFields(
          { name: "📅 Date : " + date, value: "🕒 Heure : " + heure, inline: false },
          { name: "👮 Effectif", value: effectif, inline: false },
          { name: "👤 Suspect", value: suspect, inline: false },
          { name: "📦 Objets saisis", value: objets, inline: false },
          { name: "📝 Raison", value: raison, inline: false }
        );

      await interaction.channel.send({ embeds: [embed] });
      return interaction.reply({ content: "✅ Rapport envoyé.", ephemeral: true });
    }

    // ============ /retrait-saisis ============
    if (interaction.isChatInputCommand() && interaction.commandName === "retrait-saisis") {
      if (config.retraitSaisisChannelId && interaction.channelId !== config.retraitSaisisChannelId) {
        return interaction.reply({ content: `❌ Utilise cette commande dans <#${config.retraitSaisisChannelId}>`, ephemeral: true });
      }

      const date = interaction.options.getString("date");
      const heure = interaction.options.getString("heure");
      const effectif = interaction.options.getString("effectif");
      const objets = interaction.options.getString("objets");
      const motif = interaction.options.getString("motif");

      const embed = new EmbedBuilder()
        .setColor("#F59E0B")
        .setTitle("📌 Rapport de Retrait de Saisie")
        .addFields(
          { name: "📅 Date : " + date, value: "🕒 Heure : " + heure, inline: false },
          { name: "👮 Effectif", value: effectif, inline: false },
          { name: "📦 Objets retirés", value: objets, inline: false },
          { name: "📝 Motif du retrait", value: motif, inline: false }
        );

      await interaction.channel.send({ embeds: [embed] });
      return interaction.reply({ content: "✅ Rapport envoyé.", ephemeral: true });
    }

    // ============ /absences ============
    if (interaction.isChatInputCommand() && interaction.commandName === "absences") {
      if (config.absenceChannelId && interaction.channelId !== config.absenceChannelId) {
        return interaction.reply({ content: `❌ Utilise cette commande dans <#${config.absenceChannelId}>`, ephemeral: true });
      }

      const matricule = interaction.options.getString("matricule");
      const secteur = interaction.options.getString("secteur");
      const departStr = interaction.options.getString("depart");
      const retourStr = interaction.options.getString("retour");
      const raison = interaction.options.getString("raison");

      const start = parseFRDate(departStr, false);
      const end = parseFRDate(retourStr, true);

      if (!start || !end) {
        return interaction.reply({
          content: "❌ Format date invalide. Exemple : `08/02/2026` ou `08/02/2026 17:30`",
          ephemeral: true,
        });
      }
      if (end.getTime() <= start.getTime()) {
        return interaction.reply({ content: "❌ La date de retour doit être après la date de départ.", ephemeral: true });
      }

      const member = await interaction.guild.members.fetch(interaction.user.id);
      const botMember = await interaction.guild.members.fetchMe();

      if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
        return interaction.reply({ content: "❌ Je n’ai pas la permission **Gérer les rôles**.", ephemeral: true });
      }

      const absentRole = interaction.guild.roles.cache.get(config.absentRoleId);
      if (!absentRole) {
        return interaction.reply({ content: "❌ Rôle Absent introuvable (config).", ephemeral: true });
      }
      if (absentRole.position >= botMember.roles.highest.position) {
        return interaction.reply({ content: "❌ Je ne peux pas attribuer le rôle Absent (hiérarchie).", ephemeral: true });
      }

      const embed = new EmbedBuilder()
        .setColor("#F59E0B")
        .setTitle(`📅 Absence de ${matricule} | ${secteur}`)
        .setThumbnail(interaction.user.displayAvatarURL({ size: 256 }))
        .addFields(
          { name: "Date de départ", value: start.toLocaleDateString("fr-FR"), inline: true },
          { name: "Date de retour", value: end.toLocaleDateString("fr-FR"), inline: true },
          { name: "Raison", value: raison, inline: false }
        )
        .setFooter({ text: `Dernière modification : ${formatNowFR()}` });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`abs_update_${interaction.user.id}`)
          .setLabel("📝 Mettre à jour mon absence")
          .setStyle(ButtonStyle.Secondary)
      );

      let msg;
      const existing = absDb[interaction.user.id];

      if (existing?.messageId && existing?.channelId) {
        const ch = await interaction.guild.channels.fetch(existing.channelId).catch(() => null);
        const oldMsg = ch ? await ch.messages.fetch(existing.messageId).catch(() => null) : null;
        if (oldMsg) {
          msg = await oldMsg.edit({ embeds: [embed], components: [row] });
        } else {
          msg = await interaction.channel.send({ embeds: [embed], components: [row] });
        }
      } else {
        msg = await interaction.channel.send({ embeds: [embed], components: [row] });
      }

      if (!member.roles.cache.has(absentRole.id)) {
        await member.roles.add(absentRole).catch(() => null);
      }

      absDb[interaction.user.id] = {
        messageId: msg.id,
        channelId: msg.channelId,
        startTs: start.getTime(),
        endTs: end.getTime(),
        matricule,
        secteur,
        raison,
        lastEditTs: Date.now(),
      };
      saveAbsences(absDb);

      return interaction.reply({ content: "✅ Absence envoyée + rôle **Absent** ajouté.", ephemeral: true });
    }

    // ============ Bouton UPDATE Absence ============
    if (interaction.isButton() && interaction.customId.startsWith("abs_update_")) {
      const [, , ownerId] = interaction.customId.split("_");
      if (interaction.user.id !== ownerId) {
        return interaction.reply({ content: "❌ Seul le propriétaire peut modifier son absence.", ephemeral: true });
      }

      const current = absDb[interaction.user.id];
      if (!current) {
        return interaction.reply({ content: "❌ Aucune absence enregistrée.", ephemeral: true });
      }

      const modal = new ModalBuilder()
        .setCustomId(`abs_modal_${interaction.user.id}`)
        .setTitle("Mettre à jour mon absence");

      const departInput = new TextInputBuilder()
        .setCustomId("depart")
        .setLabel("Date de départ (ex: 08/02/2026)")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setValue(new Date(current.startTs).toLocaleDateString("fr-FR"));

      const retourInput = new TextInputBuilder()
        .setCustomId("retour")
        .setLabel("Date de retour (ex: 11/02/2026)")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setValue(new Date(current.endTs).toLocaleDateString("fr-FR"));

      const raisonInput = new TextInputBuilder()
        .setCustomId("raison")
        .setLabel("Raison")
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setValue(current.raison?.slice(0, 1000) || "");

      modal.addComponents(
        new ActionRowBuilder().addComponents(departInput),
        new ActionRowBuilder().addComponents(retourInput),
        new ActionRowBuilder().addComponents(raisonInput)
      );

      return interaction.showModal(modal);
    }

    // ============ Modal SUBMIT Absence (CORRIGÉ) ============
    if (interaction.isModalSubmit() && interaction.customId.startsWith("abs_modal_")) {
      const ownerId = interaction.customId.split("_")[2];
      if (interaction.user.id !== ownerId) {
        return interaction.reply({ content: "❌ Modal invalide.", ephemeral: true });
      }

      const current = absDb[interaction.user.id];
      if (!current) {
        return interaction.reply({ content: "❌ Aucune absence enregistrée.", ephemeral: true });
      }

      const departStr = interaction.fields.getTextInputValue("depart");
      const retourStr = interaction.fields.getTextInputValue("retour");
      const raison = interaction.fields.getTextInputValue("raison");

      const start = parseFRDate(departStr, false);
      const end = parseFRDate(retourStr, true);

      if (!start || !end) {
        return interaction.reply({
          content: "❌ Format date invalide. Exemple : `08/02/2026` ou `08/02/2026 17:30`",
          ephemeral: true,
        });
      }
      // ✅ CORRECTION ICI : plus de parenthèse en trop
      if (end.getTime() <= start.getTime()) {
        return interaction.reply({
          content: "❌ La date de retour doit être après la date de départ.",
          ephemeral: true,
        });
      }

      const channel = await interaction.guild.channels.fetch(current.channelId).catch(() => null);
      const msg = channel ? await channel.messages.fetch(current.messageId).catch(() => null) : null;
      if (!msg) {
        return interaction.reply({ content: "❌ Message d’absence introuvable.", ephemeral: true });
      }

      const embed = new EmbedBuilder()
        .setColor("#F59E0B")
        .setTitle(`📅 Absence de ${current.matricule} | ${current.secteur}`)
        .setThumbnail(interaction.user.displayAvatarURL({ size: 256 }))
        .addFields(
          { name: "Date de départ", value: start.toLocaleDateString("fr-FR"), inline: true },
          { name: "Date de retour", value: end.toLocaleDateString("fr-FR"), inline: true },
          { name: "Raison", value: raison, inline: false }
        )
        .setFooter({ text: `Dernière modification : ${formatNowFR()}` });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`abs_update_${interaction.user.id}`)
          .setLabel("📝 Mettre à jour mon absence")
          .setStyle(ButtonStyle.Secondary)
      );

      await msg.edit({ embeds: [embed], components: [row] }).catch(() => null);

      absDb[interaction.user.id] = {
        ...current,
        startTs: start.getTime(),
        endTs: end.getTime(),
        raison,
        lastEditTs: Date.now(),
      };
      saveAbsences(absDb);

      return interaction.reply({ content: "✅ Absence mise à jour.", ephemeral: true });
    }

    // ============ /gav ============
    if (interaction.isChatInputCommand() && interaction.commandName === "gav") {
      if (config.gavChannelId && interaction.channelId !== config.gavChannelId) {
        return interaction.reply({ content: `❌ Utilise cette commande dans <#${config.gavChannelId}>`, ephemeral: true });
      }

      const effectifName = interaction.options.getString("nom_effectif");
      const matricule = interaction.options.getString("matricule");
      const suspect = interaction.options.getString("suspect");
      const motif = interaction.options.getString("motif");

      const startTs = Date.now();
      const tempEntry = {
        messageId: "pending",
        channelId: interaction.channelId,
        guildId: interaction.guildId,
        ownerId: interaction.user.id,
        effectifName,
        matricule,
        suspect,
        motif,
        startTs,
        endTs: null,
        endedBy: null,
      };

      const embed = makeGavEmbed(tempEntry, interaction.user.displayAvatarURL({ size: 256 }));
      const msg = await interaction.channel.send({ embeds: [embed] });

      const gavId = msg.id;
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`gav_stop_${gavId}`)
          .setLabel("🛑 Arrêter la GAV")
          .setStyle(ButtonStyle.Danger)
      );

      await msg.edit({ components: [row] }).catch(() => null);

      gavDb[gavId] = {
        ...tempEntry,
        messageId: msg.id,
        channelId: msg.channelId,
      };
      saveGavs(gavDb);

      return interaction.reply({ content: "✅ GAV lancée. (Auto-fin dans 30 minutes si non stoppée)", ephemeral: true });
    }

    // ============ Bouton STOP GAV ============
    if (interaction.isButton() && interaction.customId.startsWith("gav_stop_")) {
      const gavId = interaction.customId.split("_")[2];
      const entry = gavDb[gavId];

      if (!entry) {
        return interaction.reply({ content: "❌ GAV introuvable ou déjà terminée.", ephemeral: true });
      }

      const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
      if (!member) return interaction.reply({ content: "❌ Impossible de vérifier tes permissions.", ephemeral: true });

      if (!canStopGav(member, entry.ownerId)) {
        return interaction.reply({ content: "❌ Tu ne peux pas arrêter cette GAV.", ephemeral: true });
      }

      const now = Date.now();
      const ended = { ...entry, endTs: now, endedBy: "manual" };

      const ownerAvatar =
        (await interaction.guild.members.fetch(entry.ownerId).catch(() => null))?.user?.displayAvatarURL({ size: 256 }) || null;

      const embed = makeGavEmbed(ended, ownerAvatar);

      const disabledRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`gav_stop_${gavId}`)
          .setLabel("🛑 Arrêter la GAV")
          .setStyle(ButtonStyle.Danger)
          .setDisabled(true)
      );

      await interaction.message.edit({ embeds: [embed], components: [disabledRow] }).catch(() => null);

      delete gavDb[gavId];
      saveGavs(gavDb);

      return interaction.reply({ content: "✅ GAV arrêtée.", ephemeral: true });
    }

    // ============ Boutons GRADE ============
    if (interaction.isButton() && interaction.customId.startsWith("grade_")) {
      const reviewer = await interaction.guild.members.fetch(interaction.user.id);
      if (!canReviewGrade(reviewer)) {
        return interaction.reply({ content: "❌ Tu n’as pas la permission de traiter une demande de grade.", ephemeral: true });
      }

      const [, action, userId, roleId] = interaction.customId.split("_");
      const target = await interaction.guild.members.fetch(userId).catch(() => null);
      const role = interaction.guild.roles.cache.get(roleId);

      if (!target || !role) {
        return interaction.reply({ content: "❌ Membre ou rôle introuvable.", ephemeral: true });
      }

      const embed = EmbedBuilder.from(interaction.message.embeds[0]);
      const disabledButtons = new ActionRowBuilder().addComponents(
        ButtonBuilder.from(interaction.message.components[0].components[0]).setDisabled(true),
        ButtonBuilder.from(interaction.message.components[0].components[1]).setDisabled(true)
      );

      if (action === "refuse") {
        embed.setColor(Colors.Red).spliceFields(3, 1, { name: "📌 Statut", value: `❌ Refusé par ${interaction.user}` });

        const logEmbed = new EmbedBuilder()
          .setTitle("❌ Demande de grade REFUSÉE")
          .setColor(Colors.Red)
          .addFields(
            { name: "Membre", value: `${target} (${target.user.tag})`, inline: false },
            { name: "Rôle demandé", value: `${role}`, inline: true },
            { name: "Traité par", value: `${interaction.user}`, inline: true }
          )
          .setTimestamp();

        await sendLog(interaction.guild, logEmbed);
        return interaction.update({ embeds: [embed], components: [disabledButtons] });
      }

      if (action === "accept") {
        try {
          const botMember = await interaction.guild.members.fetchMe();

          if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
            return interaction.reply({ content: "❌ Je n’ai pas la permission **Gérer les rôles**.", ephemeral: true });
          }
          if (role.position >= botMember.roles.highest.position) {
            return interaction.reply({ content: `❌ Je ne peux pas ajouter ${role} (hiérarchie).`, ephemeral: true });
          }
          if (role.position >= reviewer.roles.highest.position) {
            return interaction.reply({ content: `❌ Tu ne peux pas accepter ${role} (plus haut/égal à toi).`, ephemeral: true });
          }

          if (config.removeOldGradeOnAccept) {
            const toRemove = target.roles.cache
              .filter((r) => isGradeRole(r.id) && r.id !== role.id)
              .map((r) => r.id);

            if (toRemove.length > 0) {
              const removable = toRemove
                .map((id) => interaction.guild.roles.cache.get(id))
                .filter((r) => r && r.position < botMember.roles.highest.position)
                .map((r) => r.id);

              if (removable.length > 0) {
                await target.roles.remove(removable);
              }
            }
          }

          await target.roles.add(role);

          embed.setColor(Colors.Green).spliceFields(3, 1, { name: "📌 Statut", value: `✅ Accepté par ${interaction.user}` });

          const logEmbed = new EmbedBuilder()
            .setTitle("✅ Demande de grade ACCEPTÉE")
            .setColor(Colors.Green)
            .addFields(
              { name: "Membre", value: `${target} (${target.user.tag})`, inline: false },
              { name: "Rôle ajouté", value: `${role}`, inline: true },
              { name: "Traité par", value: `${interaction.user}`, inline: true }
            )
            .setTimestamp();

          await sendLog(interaction.guild, logEmbed);

          return interaction.update({ embeds: [embed], components: [disabledButtons] });
        } catch (e) {
          console.error(e);
          return interaction.reply({ content: "❌ Erreur lors de l’ajout/retrait des rôles.", ephemeral: true });
        }
      }
    }
  } catch (err) {
    console.error(err);
    if (interaction.isRepliable()) {
      try {
        await interaction.reply({ content: "❌ Erreur interne.", ephemeral: true });
      } catch {}
    }
  }
});

// ===================== READY =====================
client.once("ready", async () => {
  console.log(`🤖 Connecté en tant que ${client.user.tag}`);
  await processAbsenceExpirations().catch(() => null);
  await processGavExpirations().catch(() => null);
  await processStaffListAutoUpdate().catch(() => null);
});

// ===================== START =====================
(async () => {
  if (!process.env.DISCORD_TOKEN || !process.env.CLIENT_ID || !process.env.GUILD_ID) {
    console.log("❌ Mets DISCORD_TOKEN, CLIENT_ID, GUILD_ID dans .env");
    process.exit(1);
  }
  await registerCommands();
  await client.login(process.env.DISCORD_TOKEN);
})();