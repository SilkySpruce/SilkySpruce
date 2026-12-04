const SHOP_LOCATION = {
  lat: -1.28578,
  lng: 36.82189,
};

const CBD_RADIUS_KM = 3.5;

/* -------------------------------------------------------------------------- */
/*  Fixed Tariffs: Nairobi Drop-Off Zones + Fargo Courier Countrywide         */
/* -------------------------------------------------------------------------- */

const TARIFF_TOTALS: Record<string, number> = {
  // Nairobi CBD
  "CBD": 150,
  "Nairobi CBD": 150,

  // Langata Rd corridor
  "Nairobi West": 300,
  "Mbagathi Way": 300,
  "Kenyatta Mkt": 300,
  "Kenyatta Market": 300,
  "Langata": 350,
  "Karen": 650,

  // Mombasa Rd corridor
  "South C": 300,
  "Sheikh Karume Rd": 300,
  "South B": 300,
  "Eagle Plains": 300,
  "Industrial Area": 350,
  "Nextgen": 350,
  "Enterprise Rd": 350,
  "Entreprise Rd": 350,
  "Imara Daima": 400,
  "Cabanas": 400,
  "Syokimau": 600,
  "Katani": 700,
  "Mlolongo": 700,
  "Kitengela": 900,
  "Athi River": 950,
  "Athiriver": 950,

  // Ngong Rd corridor
  "Junction": 350,
  "Lenana School": 450,
  "Ngong Racecourse": 450,
  "Riruta": 500,
  "Satellite": 500,
  "Kerarapon": 800,

  // Waiyaki Way corridor
  "Westlands": 300,
  "Riverside": 300,
  "Deloitte": 350,
  "ABC Place": 350,
  "Kianda School": 350,
  "Kangemi": 400,
  "Loresho": 450,
  "Mountain View": 450,
  "Uthiru": 550,
  "Kinoo": 600,
  "Kikuyu": 800,

  // Limuru Rd corridor
  "Parklands": 300,
  "Gigiri": 450,
  "UN": 500,
  "Runda": 550,
  "Two Rivers": 550,
  "Rosslyn": 550,
  "Ruaka": 600,
  "Lower Kabete": 600,
  "Kitisuru": 600,
  "Thigiri": 600,

  // Thika Rd corridor
  "Roysambu": 350,
  "Garden City": 400,
  "Garden Estate": 400,
  "Grden Estate": 400,
  "Zimmerman": 400,
  "Kasarani": 450,
  "Kahawa Sukari": 500,
  "Kahawa Wendani": 500,
  "Githurai": 500,
  "Kahawa West": 550,
  "Jacaranda Gardens": 550,
  "Ruiru": 650,

  // Embakasi & Kilimani / Upper Hill corridors
  "Kilimani": 300,
  "Kileleshwa": 300,
  "Yaya": 300,
  "Upper Hill": 300,
  "Upperhill": 300,
  "Jogoo Rd": 350,
  "Lavington": 350,
  "Buruburu": 400,
  "Amboseli": 400,
  "Greenspan": 450,
  "Umoja": 450,
  "Nyayo Estate": 450,
  "Fedha": 450,
  "Kawangware": 450,
  "Utawala": 650,

  // Rift Valley routes (Fargo Courier)
  "Baraton": 805, "Bungoma": 690, "Burnt forest": 745, "Chwele": 690,
  "Eldama Ravine": 540, "Eldoret": 520, "Engineer": 460, "Gilgil": 400,
  "Iten": 520, "Kabarnet": 665, "Kapenguria": 895, "Kapsabet": 715,
  "Kijabe": 400, "Kimilili": 690, "Kitale": 600, "Limuru": 400,
  "Lodwar": 2360, "Lokichogio": 3275, "Lugari": 690, "Mai Mahiu": 485,
  "Malaba": 690, "Maralal": 1265, "Moi's Bridge": 610, "Molo": 550,
  "Mumias": 690, "Nairetoi": 1095, "Naivasha": 400, "Nakuru": 415,
  "Nandi Hills": 715, "Narok": 485, "Njoro": 550, "Nyahururu": 550,
  "Nzoia": 815, "Olkalau": 550, "Rumuruti": 575, "Talek": 780,
  "Turbo": 745, "Webuye": 690,

  // Mt Kenya routes (Fargo Courier)
  "Chogoria": 550, "Chuka": 485, "Embu": 485, "Garissa": 860, "Isiolo": 745,
  "Juja": 400, "Kagio": 460, "Kangari": 400, "Kangema": 485, "Karatina": 460,
  "Kenol": 400, "Kerugoya": 460, "Kiganjo": 470, "Kutus": 460,
  "Makutano": 530, "Makuyu": 415, "Marsabit": 1095, "Matuu": 485,
  "Maua": 745, "Meru": 550, "Minjila": 1150, "Moyale": 3505,
  "Mukurweini": 470, "Murang'a": 415, "Murarandia": 485, "Mwea": 470,
  "Mwingi": 635, "Nanyuki": 600, "Naromoru": 600, "Nkubu": 530,
  "Nyeri": 485, "Othaya": 485, "Runyenjes": 485,
  "Sabasaba": 415, "Sagana": 550, "Thika": 400, "Timau": 600,

  // Lake routes (Fargo Courier)
  "Ahero": 735, "Awendo": 690, "Bomet": 575, "Bondo": 735, "Busia": 760,
  "Homabay": 805, "Isebania": 850, "Kakamega": 665, "Kehancha": 850,
  "Kendubay": 860, "Kericho": 550, "Keroka": 690, "Kilgoris": 690,
  "Kisii": 575, "Kisumu": 575, "Litein": 575, "Londiani": 575,
  "Luanda": 760, "Maseno": 575, "Mbale": 550, "Mbita": 830, "Migori": 690,
  "Muhoroni": 760, "Nambale": 770, "Nyamira": 575, "Ogembo": 690,
  "Oyugis": 690, "Rachuonyo": 860, "Rongo": 690, "Sabatia": 550,
  "Siaya": 745, "Sotik": 575, "Ugunja": 745,

  // Beach routes (Fargo Courier)
  "Diani": 885, "Garsen": 1610, "Kilifi": 920, "Lamu": 2360, "Malindi": 965,
  "Mariakani": 735, "Mombasa": 735, "Mpeketoni": 2360, "Mtwapa": 735,
  "Mwatate": 920, "Taveta": 975, "Voi": 690, "Watamu": 975, "Wundanyi": 965,

  // Outer Nairobi routes (Fargo Courier)
  "Emali": 665, "Isinya": 485, "Kajiado": 485,
  "Kangundo": 460, "Kibwezi": 665, "Kitui": 520,
  "Machakos": 485, "Makindu": 665, "Masii": 575, "Mtito Andei": 690,
  "Mutomo": 690, "Mwala": 690, "Namanga": 770, "Oloitoktok": 770,
  "Sultan hamud": 665, "Tala": 485, "Wote": 520,

  // General Nairobi fallback
  "Gatundu": 400, "Githunguri": 400, "Kiambu": 400,
  "Nairobi": 345, "Ngong": 400, "Ongata rongai": 400,
};

/* Build a normalised lookup so "  NAIVASHA ", "Moi’s Bridge", "Lodwar*" all match. */
function normalizeTown(name: string): string {
  return name
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const TARIFF_LOOKUP = new Map<string, string>(
  Object.keys(TARIFF_TOTALS).map((town) => [normalizeTown(town), town])
);

// Sorted longest-first so "Nairobi West" or "Nairobi CBD" matches before generic "Nairobi"
const SORTED_TARIFF_KEYS = Array.from(TARIFF_LOOKUP.entries()).sort(
  (a, b) => b[0].length - a[0].length
);

/** Returns the canonical tariff town name, or null if the town isn't on the tariff. */
export function findTariffTown(town?: string | null): string | null {
  if (!town) return null;
  const norm = normalizeTown(town);
  if (TARIFF_LOOKUP.has(norm)) {
    return TARIFF_LOOKUP.get(norm)!;
  }
  return null;
}

/** Matches a specific drop-off estate/zone inside a full street address string. */
function findTariffInAddress(address?: string | null): string | null {
  if (!address) return null;
  const norm = normalizeTown(address);
  for (const [key, canonical] of SORTED_TARIFF_KEYS) {
    if (key === "nairobi" || key === "un") continue; // Avoid false substring matches on "un" or generic "nairobi"
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (regex.test(norm)) {
      return canonical;
    }
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/*  Distance-based fallback                                                   */
/* -------------------------------------------------------------------------- */

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371; // Radius of the Earth in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in kilometers
}

function roundToCleanNumber(amount: number, step = 10): number {
  return Math.ceil(amount / step) * step;
}

function calculateDistanceBasedFee(customerLat?: number, customerLng?: number) {
  if (!customerLat || !customerLng) return 300; // Default fallback fee if location is missing
  const distanceKm = calculateDistance(SHOP_LOCATION.lat, SHOP_LOCATION.lng, customerLat, customerLng);

  // Nairobi CBD flat rate (within 3.5 km of Tom Mboya St shop coordinates)
  if (distanceKm <= CBD_RADIUS_KM) {
    return 150;
  }

  // Dynamic Tiered Pricing Structure outside 3.5 km CBD
  const baseFee = 200; // Base delivery fee right outside CBD
  const ratePerKm = 50; // KSh 50 for every kilometer beyond 3.5 km

  const extraKm = distanceKm - CBD_RADIUS_KM;
  const rawFee = baseFee + extraKm * ratePerKm;
  const totalFee = roundToCleanNumber(rawFee, 10);

  return Math.min(totalFee, 1500); // Cap at KSh 1500 for very long distances
}

/* -------------------------------------------------------------------------- */
/*  Public API                                                                */
/* -------------------------------------------------------------------------- */

export interface ShippingOptions {
  /** Destination town/branch name (e.g. from the customer's address). */
  town?: string | null;
  /** Optional full street/estate address so specific Nairobi zones (e.g. "Karen, Nairobi") match before generic "Nairobi". */
  address?: string | null;
}

export interface ShippingQuote {
  totalFee: number;
  source: "tariff" | "distance";
  town?: string;
}

export function getShippingQuote(
  customerLat?: number,
  customerLng?: number,
  options: ShippingOptions = {}
): ShippingQuote {
  // 1. Check all fixed Nairobi drop-off zones FIRST (e.g. "South B", "Upper Hill", "Kilimani", "Nairobi CBD")
  const addressZone = findTariffInAddress(options.address);
  if (addressZone) {
    return { totalFee: TARIFF_TOTALS[addressZone], source: "tariff", town: addressZone };
  }

  // 2. Check exact town/city match (e.g. "Nakuru", "Eldoret", "CBD")
  const tariffTown = findTariffTown(options.town);
  if (tariffTown) {
    // If city is generic "Nairobi" and address didn't match a named zone, check 3.5 km CBD radius
    if (tariffTown === "Nairobi" && customerLat && customerLng) {
      const distanceKm = calculateDistance(SHOP_LOCATION.lat, SHOP_LOCATION.lng, customerLat, customerLng);
      if (distanceKm <= CBD_RADIUS_KM) {
        return { totalFee: 150, source: "distance", town: "Nairobi CBD" };
      }
    }
    return { totalFee: TARIFF_TOTALS[tariffTown], source: "tariff", town: tariffTown };
  }

  // 3. Fallback to distance-based pricing (150 within 3.5 km CBD, cleanly rounded outside)
  const totalFee = calculateDistanceBasedFee(customerLat, customerLng);
  return { totalFee, source: "distance" };
}

/** Drop-in replacement: tariff price if the town/zone is listed, otherwise distance-based. */
export function calculateShippingFee(
  customerLat?: number,
  customerLng?: number,
  options: ShippingOptions = {}
) {
  return getShippingQuote(customerLat, customerLng, options).totalFee;
}