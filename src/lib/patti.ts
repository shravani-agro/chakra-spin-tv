export const ANK_GROUPS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;

export type AnkDigit = (typeof ANK_GROUPS)[number];

export const PATTI_BY_ANK: Record<AnkDigit, readonly string[]> = {
  "1": [
    "100", "119", "128", "137", "146", "155", "227", "236", "245", "290", "335",
    "344", "380", "399", "470", "489", "560", "579", "588", "669", "678", "777",
  ],
  "2": [
    "110", "129", "138", "147", "156", "200", "228", "237", "246", "255", "336",
    "345", "390", "444", "480", "499", "570", "589", "660", "679", "688", "778",
  ],
  "3": [
    "111", "120", "139", "148", "157", "166", "229", "238", "247", "256", "300",
    "337", "346", "355", "445", "490", "580", "599", "670", "689", "779", "788",
  ],
  "4": [
    "112", "130", "149", "158", "167", "220", "239", "248", "257", "266", "338",
    "347", "356", "400", "446", "455", "590", "680", "699", "770", "789", "888",
  ],
  "5": [
    "113", "122", "140", "159", "168", "177", "230", "249", "258", "267", "339",
    "348", "357", "366", "447", "456", "500", "555", "690", "780", "799", "889",
  ],
  "6": [
    "114", "123", "150", "169", "178", "222", "240", "259", "268", "277", "330",
    "349", "358", "367", "448", "457", "466", "556", "600", "790", "880", "899",
  ],
  "7": [
    "115", "124", "133", "160", "179", "188", "223", "250", "269", "278", "340",
    "359", "368", "377", "449", "458", "467", "557", "566", "700", "890", "999",
  ],
  "8": [
    "116", "125", "134", "170", "189", "224", "233", "260", "279", "288", "350",
    "369", "378", "440", "459", "468", "477", "558", "567", "666", "800", "990",
  ],
  "9": [
    "117", "126", "135", "144", "180", "199", "225", "234", "270", "289", "333",
    "360", "379", "388", "450", "469", "478", "559", "568", "577", "667", "900",
  ],
  "0": [
    "118", "127", "136", "145", "190", "226", "235", "244", "280", "299", "334",
    "370", "389", "460", "479", "488", "550", "569", "578", "668", "677", "000",
  ],
};

export const PATTI_LIST: string[] = ANK_GROUPS.flatMap((ank) => [...PATTI_BY_ANK[ank]]);

const PATTI_SET = new Set(PATTI_LIST);

const PATTI_TO_ANK = new Map<string, AnkDigit>(
  ANK_GROUPS.flatMap((ank) => PATTI_BY_ANK[ank].map((patti) => [patti, ank] as const)),
);

export function calculateAnk(patti: string): AnkDigit | null {
  if (!/^\d{3}$/.test(patti)) return null;
  const sum = patti.split("").reduce((total, digit) => total + Number(digit), 0);
  return String(sum % 10) as AnkDigit;
}

export function isValidPatti(patti: string) {
  return PATTI_SET.has(patti);
}

export function getAnkForPatti(patti: string): AnkDigit | null {
  return PATTI_TO_ANK.get(patti) ?? null;
}

export function validatePattiCatalog() {
  const errors: string[] = [];
  const seen = new Set<string>();

  if (ANK_GROUPS.length !== 10) {
    errors.push(`Expected 10 Ank groups, found ${ANK_GROUPS.length}`);
  }

  for (const ank of ANK_GROUPS) {
    const group = PATTI_BY_ANK[ank];
    if (group.length !== 22) {
      errors.push(`Ank ${ank} has ${group.length} Patti instead of 22`);
    }
    for (const patti of group) {
      if (!/^\d{3}$/.test(patti)) {
        errors.push(`Invalid Patti format: ${patti}`);
        continue;
      }
      if (seen.has(patti)) {
        errors.push(`Duplicate Patti: ${patti}`);
      }
      seen.add(patti);
      const computed = calculateAnk(patti);
      if (computed !== ank) {
        errors.push(`Patti ${patti} in Ank ${ank} calculates to Ank ${computed}`);
      }
    }
  }

  if (seen.size !== 220) {
    errors.push(`Expected 220 unique Patti, found ${seen.size}`);
  }

  return { valid: errors.length === 0, totalPatti: seen.size, errors };
}

export function getYouTubeVideoId(value: string) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    let id = "";

    if (hostname === "youtu.be") {
      id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    } else if (hostname === "youtube.com" || hostname === "m.youtube.com" || hostname === "youtube-nocookie.com") {
      if (url.pathname === "/watch") id = url.searchParams.get("v") ?? "";
      if (/^\/(embed|shorts|live)\//.test(url.pathname)) {
        id = url.pathname.split("/").filter(Boolean)[1] ?? "";
      }
    }

    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function getYouTubeEmbedUrl(
  value: string,
  options?: { muted?: boolean; autoplay?: boolean; controls?: boolean; playlistIds?: string[] },
) {
  const id = getYouTubeVideoId(value);
  if (!id) return null;
  const params = new URLSearchParams({
    controls: options?.controls === false ? "0" : "1",
    rel: "0",
    playsinline: "1",
    modestbranding: "1",
    iv_load_policy: "3",
    disablekb: options?.controls === false ? "1" : "0",
    enablejsapi: "1",
    mute: options?.muted === false ? "0" : "1",
    autoplay: options?.autoplay ? "1" : "0",
    loop: "1",
  });
  if (options?.playlistIds && options.playlistIds.length > 0) {
    params.set("playlist", options.playlistIds.join(","));
  } else {
    params.set("playlist", id);
  }
  return `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`;
}
