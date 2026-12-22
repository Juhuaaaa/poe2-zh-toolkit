(function (root) {
  "use strict";

  const NBSP_RE = /\u00a0/g;
  const CRLF_RE = /\r\n?/g;
  const SPACES_RE = /[ \t]+/g;
  const DASH_CLASS = "—–−-";

  // Match parenthesized numeric ranges first, e.g. (5—8), (1.5-2.5), (-10—-5)
  // Then match standalone unsigned numbers (keeping leading + or - outside #).
  const RANGE_OR_NUM_RE = new RegExp(
    `\\(\\s*[+-]?\\d+(?:\\.\\d+)?\\s*[${DASH_CLASS}]\\s*[+-]?\\d+(?:\\.\\d+)?\\s*\\)|\\d+(?:\\.\\d+)?`,
    "g"
  );

  // When a tooltip displays a range WITHOUT parentheses in certain damage lines
  // e.g. "Adds 9 to 17 Cold Damage", each number is extracted separately as `#`.
  // That aligns with PoE2DB "Adds (8—10) to (15—18) Cold Damage" -> "Adds # to # Cold Damage"!

  function normalizeWhitespace(text) {
    if (!text) return "";
    return String(text)
      .replace(CRLF_RE, "\n")
      .replace(NBSP_RE, " ")
      .split("\n")
      .map((line) => line.replace(SPACES_RE, " ").trim())
      .join("\n")
      .trim();
  }

  function extractNumbersAndTemplate(text) {
    const cleaned = normalizeWhitespace(text);
    const numbers = [];
    const template = cleaned.replace(RANGE_OR_NUM_RE, (match) => {
      numbers.push(match);
      return "#";
    });
    return { template, numbers };
  }

  function fillTemplate(zhTemplate, numbers) {
    if (!zhTemplate) return "";
    if (!numbers || numbers.length === 0) return zhTemplate;
    let idx = 0;
    return zhTemplate.replace(/#/g, () => {
      const val = idx < numbers.length ? numbers[idx] : "#";
      idx += 1;
      return val;
    });
  }

  function getSignNeutralKey(template) {
    if (!template) return "";
    return template.replace(/([+-])#/g, "#");
  }

  const SINGULAR_PLURAL_RULES = [
    [/\bseconds\b/gi, "second"],
    [/\bsecond\b/gi, "seconds"],
    [/\btimes\b/gi, "time"],
    [/\btime\b/gi, "times"],
    [/\btargets\b/gi, "target"],
    [/\btarget\b/gi, "targets"],
    [/\bcharges\b/gi, "charge"],
    [/\bcharge\b/gi, "charges"],
    [/\bsockets\b/gi, "socket"],
    [/\bsocket\b/gi, "sockets"],
    [/\blevels\b/gi, "level"],
    [/\blevel\b/gi, "levels"],
    [/\bprojectiles\b/gi, "projectile"],
    [/\bprojectile\b/gi, "projectiles"],
    [/\barrows\b/gi, "arrow"],
    [/\barrow\b/gi, "arrows"],
    [/\benemies\b/gi, "enemy"],
    [/\benemy\b/gi, "enemies"],
    [/\ballies\b/gi, "ally"],
    [/\bally\b/gi, "allies"],
    [/\badditional\b/gi, "additional"],
    [/\bchains\b/gi, "chain"],
    [/\bchain\b/gi, "chains"],
    [/\bmeters\b/gi, "meter"],
    [/\bmeter\b/gi, "meters"],
    [/\bmetres\b/gi, "metre"],
    [/\bmetre\b/gi, "metres"],
    [/\bstacks\b/gi, "stack"],
    [/\bstack\b/gi, "stacks"],
    [/\bpoints\b/gi, "point"],
    [/\bpoint\b/gi, "points"],
    [/\bminions\b/gi, "minion"],
    [/\bminion\b/gi, "minions"],
    [/\btotems\b/gi, "totem"],
    [/\btotem\b/gi, "totems"],
    [/\bcharms\b/gi, "charm"],
    [/\bcharm\b/gi, "charms"],
    [/\bflasks\b/gi, "flask"],
    [/\bflask\b/gi, "flasks"],
    [/\bcurses\b/gi, "curse"],
    [/\bcurse\b/gi, "curses"],
    [/\bslots\b/gi, "slot"],
    [/\bslot\b/gi, "slots"],
    [/\bweapon sets\b/gi, "weapon set"],
    [/\bweapon set\b/gi, "weapon sets"],
    [/\brelics\b/gi, "relic"],
    [/\brelic\b/gi, "relics"],
    [/\brunes\b/gi, "rune"],
    [/\brune\b/gi, "runes"],
    [/\bgems\b/gi, "gem"],
    [/\bgem\b/gi, "gems"],
    [/\bskills\b/gi, "skill"],
    [/\bskill\b/gi, "skills"],
    [/\bhits\b/gi, "hit"],
    [/\bhit\b/gi, "hits"],
    [/\battacks\b/gi, "attack"],
    [/\battack\b/gi, "attacks"],
    [/\bspells\b/gi, "spell"],
    [/\bspell\b/gi, "spells"],
    [/\bailments\b/gi, "ailment"],
    [/\bailment\b/gi, "ailments"],
    [/\bmodifiers\b/gi, "modifier"],
    [/\bmodifier\b/gi, "modifiers"],
    [/\bpassives\b/gi, "passive"],
    [/\bpassive\b/gi, "passives"],
    [/\bnodes\b/gi, "node"],
    [/\bnode\b/gi, "nodes"],
    [/\bjewels\b/gi, "jewel"],
    [/\bjewel\b/gi, "jewels"],
    [/\bauras\b/gi, "aura"],
    [/\baura\b/gi, "auras"],
    [/\bbuffs\b/gi, "buff"],
    [/\bbuff\b/gi, "buffs"],
    [/\bdebuffs\b/gi, "debuff"],
    [/\bdebuff\b/gi, "debuffs"],
    [/\bspirits\b/gi, "spirit"],
    [/\bspirit\b/gi, "spirits"],
    [/\bbolts\b/gi, "bolt"],
    [/\bbolt\b/gi, "bolts"],
    [/\bwildshards\b/gi, "wildshard"],
    [/\bwildshard\b/gi, "wildshards"],
    [/\bpoisons\b/gi, "poison"],
    [/\bpoison\b/gi, "poisons"],
    [/\bpillars\b/gi, "pillar"],
    [/\bpillar\b/gi, "pillars"],
    [/\bstrikes\b/gi, "strike"],
    [/\bstrike\b/gi, "strikes"],
    [/\bsigils\b/gi, "sigil"],
    [/\bsigil\b/gi, "sigils"],
  ];

  function getSingularPluralVariants(template) {
    const out = new Set();
    for (let i = 0; i < SINGULAR_PLURAL_RULES.length; i++) {
      const [re, rep] = SINGULAR_PLURAL_RULES[i];
      if (re.test(template)) {
        re.lastIndex = 0;
        const v = template.replace(re, rep);
        if (v !== template) out.add(v);
      }
      re.lastIndex = 0;
    }
    return Array.from(out);
  }

  function hasCJK(text) {
    return /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/.test(text);
  }

  const api = {
    normalizeWhitespace,
    extractNumbersAndTemplate,
    fillTemplate,
    getSignNeutralKey,
    getSingularPluralVariants,
    hasCJK,
  };

  root.Poe2ZhNormalizer = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
