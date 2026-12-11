// The course document. Plan units are feet; plan (x, y) is east and south from the site's
// north-west corner (north is up), and maps to 3D world (x, z) with Y up.

export type P = { x: number; y: number };

/** Tee colors, longest to shortest (the PDGA's Gold / Blue / White / Red skill levels, plus Green). */
export type TeeLevel = "gold" | "blue" | "white" | "red" | "green" | "purple";
export type TeeSurface = "concrete" | "turf" | "rubber" | "pavers" | "gravel" | "natural";
export type PinPosition = "A" | "B" | "C" | "D";
/** What a raised basket stands on (or hangs from). */
export type BasketMount = "pole" | "mound" | "pyramid" | "stump" | "boulder" | "platform" | "hanging";
/** What a pyramid under a basket is built of. */
export type MountMaterial = "timber" | "stone" | "concrete" | "grass";
/** What's on a wood or stone pyramid's steps (a stone one's usual: capstone slabs). */
export type MountFill = "gravel" | "grass" | "woodchips" | "slab";

export interface BaseItem {
  id: string;
  x: number;
  y: number;
  /** Degrees, clockwise on screen from east (+x). */
  rotation: number;
  /** Locked in place: it can be picked, but not moved, reshaped or deleted. */
  locked?: boolean;
  /** Brought in by an import: what it was like when it came (`signOf` in lib/importSite). One
   * changed since is yours: a new lookup, bringing the site in again or Remove leave it alone. */
  importSig?: string;
}

/** A tee pad (one hole can have several, one per tee color). */
export interface TeeItem extends BaseItem {
  type: "tee";
  holeId: string;
  level: TeeLevel;
  /** Pad size in feet (width across the throw, length along it). */
  padWidth: number;
  padLength: number;
  surface: TeeSurface;
  /** Turned by hand; otherwise the pad faces down its hole. */
  aimFixed?: boolean;
  /** Its own turns, in order from the tee to the basket (unset: the hole's turns still ahead of
   * it). */
  doglegs?: P[];
  /** Its own par (unset: the hole's). */
  par?: number;
  /** Its throw line left off the course map (this tee on this hole alone; a tee color's line on
   * every hole is hidden in the map's Lines). */
  noLine?: true;
}

/** A basket (target). A hole can have several pin positions (A, B, C...). */
export interface BasketItem extends BaseItem {
  type: "basket";
  holeId: string;
  /** Other holes played to this basket too (each from its own tee, with its own number). */
  alsoHoles?: string[];
  position: PinPosition;
  /** Raised on a platform or slope above the ground, ft (an elevated basket). */
  raised?: number;
  /** Its make and model, as typed or brought in from a file (e.g. "Discraft ChainStar"). */
  model?: string;
  /** What it stands on, `raised` above the ground (unset: in the ground; raised with none said, a
   * longer pole). */
  mount?: BasketMount;
  /** A pyramid's tiers (unset: 3). */
  mountTiers?: number;
  /** A pyramid's material (unset: timber). */
  mountMaterial?: MountMaterial;
  /** What fills a wood or stone pyramid's steps (unset: gravel in wood, capstones on stone). */
  mountFill?: MountFill;
  /** Its mount's width on the ground, ft (unset: the mount's usual for its height). */
  mountWidth?: number;
  /** A platform's other side, ft (unset: square). */
  mountLength?: number;
  /** A boulder's stone (unset: granite) and its shape's seed (unset: its size's own). */
  mountStone?: RockStone;
  mountSeed?: number;
  /** Its own band color (unset: the course's). */
  band?: string;
}

/** A mandatory: the disc must pass on this side of it (an arrow sign on a post or a tree). */
/** A leader line's settings (unset: the default). */
export interface Leader {
  show?: boolean;
  line?: "dotted" | "dashed" | "solid";
  shape?: "straight" | "curved" | "elbow";
  end?: "none" | "circle" | "arrow";
  /** "": the labels' ink (a mark's own, over every one's color). */
  color?: string;
  width?: number;
  opacity?: number;
}

export interface MandoItem extends BaseItem {
  type: "mando";
  holeId?: string;
  /** The side the disc must pass: as seen looking along the arrow (rotation = direction of play). */
  side: "left" | "right";
  /** A one-way gate for a double mando: its partner. */
  pairId?: string;
}

/** Where a player throws from after missing a mando or going OB. */
export interface DropZoneItem extends BaseItem {
  type: "dropzone";
  holeId?: string;
}

export type TreeKind = "deciduous" | "conifer" | "bush";
export interface TreeItem extends BaseItem {
  type: "tree";
  /** Crown radius, ft. */
  radius: number;
  height?: number;
  width?: number;
  treeType?: TreeKind;
  color: string;
  /** Its shape among the kind's variants, and its exact leaf color: a tree made the course's own
   * from a wood or the survey keeps the look it had there. */
  variant?: number;
  leaf?: string;
  /** Its species within the kind (an oak or an ash, a round or an airy bush…) and its seed: a new
   * seed grows a different tree of the same species. */
  species?: string;
  seed?: number;
  /** Where its branches start, a share of the trunk (unset: the species' own). */
  crownBase?: number;
  /** Lean from upright, degrees, toward `leanDir` (degrees clockwise from north). */
  lean?: number;
  leanDir?: number;
  /** Main limbs off the trunk (a pine: its branches up the trunk). */
  limbs?: number;
  /** Trunk thickness and leaves, 1 = the species' own. */
  trunk?: number;
  fullness?: number;
  /** Found on the imported aerial photo, or mapped on OpenStreetMap (one by one, in a row, or a
   * hedge's bushes): replaced on re-import. */
  importSource?: "photo" | "osm" | "lidar";
}

/** A rock: a boulder, a block, a ledge of stacked beds, bedrock breaking through (an outcrop), a
 * cluster of rocks, or a dry-stone wall. */
export type RockKind = "boulder" | "block" | "ledge" | "outcrop" | "cluster" | "wall";
/** The stone it's made of (its scan in public/rocks). */
export type RockStone = "granite" | "fieldstone" | "sandstone" | "basalt" | "redgranite";
/** Its side view: a dome, a flat top (a seat or a tee rock) or a peak. */
export type RockProfile = "round" | "flat" | "peak";
export interface RockItem extends BaseItem {
  type: "rock";
  kind: RockKind;
  stone: RockStone;
  /** Its size, ft: along its own long side, across it, and how tall (from its foot, buried part and all). */
  length: number;
  width: number;
  height: number;
  /** How much of its height is in the ground (unset: its kind's). */
  buried?: number;
  /** 0 rounded, 1 jagged (unset: 0.5). */
  edges?: number;
  /** How much moss and lichen, 0 to 1 (unset: a little). */
  moss?: number;
  lichen?: number;
  /** A new seed makes a different rock of the same size and stone. */
  seed?: number;
  /** A boulder's or block's side view (unset: rounded). */
  profile?: RockProfile;
  /** A boulder's or block's outline drawn by hand, where it meets the ground: plan feet round its
   * middle, before its turn (unset: an oval of its length and width). */
  outline?: P[];
}
/** What a rock surface (an area of kind "rock") is: bare bedrock, broken rock (loose stones), rocky
 * ground (soil with stones), or a cliff's face. */
export type RockLook = "bedrock" | "broken" | "rocky" | "cliff";

/** What a park's thing is on OpenStreetMap (a ball field, a playground, a pool…), kept with it
 * as it came, whatever kind it's drawn as. */
export type ParkKind = "pitch" | "playground" | "pool" | "dog_park" | "court" | "garden" | "sports_centre" | "track" | "skatepark" | "fountain" | "splash_pad" | "water_tower" | "shed" | "flagpole" | "goal" | "backstop" | "infield" | "outfield";
export type ParkDetail = { what: ParkKind; sport?: string; surface?: string };

export type AmenityKind = "bench" | "trash" | "sign" | "kiosk" | "restroom" | "parking" | "water" | "practice" | "shelter" | "bridge" | "firstaid" | "picnic" | "here"
  | "grill" | "fitness" | "flagpole" | "light" | "pole" | "bikerack" | "fountain" | "gate";
export interface AmenityItem extends BaseItem {
  type: "amenity";
  kind: AmenityKind;
  label?: string;
  /** Brought in from OpenStreetMap (replaced on re-import). */
  importSource?: "osm";
  /** Its mark on the map and over it in 3D: unset, as its kind and the map's Amenity marks say
   * (Auto); true always; false never. */
  mark?: boolean;
  /** How far it spans, ft (a gate: across the road or path it closes). */
  width?: number;
}

export interface LabelItem extends BaseItem {
  type: "label";
  text: string;
  fontSize: number;
  color: string;
}

/** Areas drawn on the map. OB and hazards are what play cares about; the rest make the map read. */
export type AreaKind = "ob" | "hazard" | "casual" | "water" | "fairway" | "green" | "woods" | "rough" | "nogo" | "parking" | "building" | "sand" | "field" | "rock";
/** A ball field's size, by who plays on it. */
export type FieldLeague = "teeball" | "little" | "softball" | "high";
/** The pieces a field or court is made of, each picked and set on its own. */
export type FieldPart = "grass" | "infield" | "mound" | "lines" | "backstop" | "fence" | "dugouts" | "track" | "courts" | "surround" | "nets";
/** A part's own settings: off; its height, distance and width (ft; what each is for depends on
 * the part: a backstop's height and how far behind home, a dugout's length and how far out); a
 * color by name; mown bands (0: none). */
export type FieldPartSet = { off?: boolean; h?: number; d?: number; w?: number; c?: string; n?: number };
export type CourtColors = "blue" | "green" | "red";
/** What a park's field, court or play area is (an area of kind "field"). */
export type FieldKind = "baseball" | "softball" | "soccer" | "football" | "multi" | "tennis" | "pickleball" | "basketball" | "volleyball"
  | "playground" | "pool" | "splash" | "dog" | "skate" | "track" | "garden";
/** What a wood's underbrush is: a mix, or mostly thicket shrubs, briars and thorns, or weeds. */
export type BrushKind = "mixed" | "thicket" | "briars" | "weeds";

export interface AreaItem extends BaseItem {
  /** Straight between its corners (unset: a smooth curve through them, but parking and buildings). */
  straight?: boolean;
  /** More holes it belongs to (an OB line along two fairways): with `holeId`, all of them. */
  alsoHoles?: string[];
  type: "area";
  kind: AreaKind;
  /** A field, court or play area: what it is (unset: a plain sports field). */
  field?: FieldKind;
  /** Out of play (a field's own rule; playgrounds, pools and the like start out of play): players
   * stay out of it, as with an Out of play area. */
  outOfPlay?: boolean;
  /** Its markings turned this many degrees from the outline's own long side (unset: lined up with it);
   * a ball field's home plate at corner `home` of its outline (unset: the corner nearest a right angle). */
  fieldTurn?: number;
  home?: number;
  /** A ball field's home plate placed by hand: from corner `home`, this far along the corner's
   * middle line (x) and across it (y) (ft); the field faces the middle of its outline from there
   * (unset: just in from the corner). */
  plate?: P;
  /** A ball field's size, by who plays on it (unset: worked out from the outline). */
  league?: FieldLeague;
  /** Its parts' own settings: one switched off, a backstop's height and how far behind home it
   * stands, a fence's height (by part). */
  parts?: Partial<Record<FieldPart, FieldPartSet>>;
  /** Courts' colors (unset: blue courts in green). */
  courtColors?: CourtColors;
  /** Outline in plan coordinates (x, y of the item is its middle). */
  points: P[];
  /** For one hole only (unset: the whole course). */
  holeId?: string;
  label?: string;
  /** Out of bounds: water is unless set false; true also draws the red OB edge on the map. */
  ob?: boolean;
  /** A hazard (a stroke's penalty, played from where it went in): its dashed hazard edge on the
   * map. Never OB as well. */
  hazard?: boolean;
  /** The stretches of its edge that are OB, each from-to as fractions round it from its first
   * point (unset: all the way round). */
  obStretches?: [number, number][];
  /** Woods: which trees stand in it in 3D: those measured from the air (the default, when the
   * course has them), custom (the measured ones, plus `patches` of drawn trees filling in where
   * the survey saw none or they've grown since), drawn trees only, or none (measured ones inside
   * cut down). */
  trees?: "measured" | "custom" | "drawn" | "none";
  /** Custom: patches drawn inside the wood where drawn trees fill in between the measured ones,
   * each as thickly as its `fill` says (0.1 to 1). */
  patches?: { points: P[]; fill: number }[];
  /** Woods filled by the app: its mix (shares of pines and of bushes; the rest leafy), how thick
   * (1 = usual), and its trees' heights (ft). Unset: the landscape's. */
  pines?: number;
  /** A stand's one species (lib/treeMix: oak, pear, spruce…), the Trees tool's or set in its panel;
   * unset: the course's kinds of trees. */
  species?: string;
  bushes?: number;
  density?: number;
  heights?: [number, number];
  /** Its heights hold for every tree in it: the measured ones it keeps too, and its treetops on
   * the painted map (set along with them from its panel). Unset on a wood whose heights are from
   * before that: only the trees it grows in 3D, as it was drawn then. */
  heightsAll?: true;
  /** Underbrush beneath its trees: bushes and young trees, light to heavy (unset: none). */
  underbrush?: "light" | "medium" | "heavy";
  /** What the underbrush is: a mix (unset), thicket shrubs, briars and thorns, or weeds. */
  brushKind?: BrushKind;
  /** Sections of the wood with underbrush of their own (none, or light to heavy, and its own
   * kind, unset: the wood's): the wood's own setting covers the rest. */
  brush?: { points: P[]; level: "none" | "light" | "medium" | "heavy"; kind?: BrushKind }[];
  /** How much thicker underbrush grows along the wood's edge, where light gets in, than deep
   * inside: 0 even everywhere, 1 almost none deep inside (unset: 0.6). */
  brushEdge?: number;
  /** Brought in from OpenStreetMap, or found on the satellite photo (replaced on re-import). */
  importSource?: "osm" | "photo" | "lidar" | "usgs" | "nwi";
  /** From OpenStreetMap: what it is there (a ball field, a playground), whatever kind it's drawn as. */
  park?: ParkDetail;
  /** A rock surface: what it is (unset: bedrock), its stone (unset: granite), how much grass grows
   * through it and how many loose stones lie on it, 0 to 1 (unset: its look's). */
  rockLook?: RockLook;
  stone?: RockStone;
  grassBetween?: number;
  looseStones?: number;
}

/** Lines drawn on the map: OB lines (the line itself is OB), paths, roads, fences, streams. */
/** The tiers paths and roads stack in where they cross. */
export type PathTier = "dirt" | "gravel" | "walkway" | "road";
export type LineKind = "ob" | "path" | "road" | "fence" | "stream" | "walk" | "power" | "hedge" | "wall";
/** A fence in 3D: wooden posts with two rails, solid boards, or chain link on metal posts. */
export type FenceStyle = "rail" | "boards" | "chain";
/** What a path or a walk between holes is made of. */
export type PathSurface = "dirt" | "gravel" | "woodchips" | "grass" | "paved";
export interface LineItem extends BaseItem {
  /** More holes it belongs to (an OB line along two fairways): with `holeId`, all of them. */
  alsoHoles?: string[];
  type: "line";
  kind: LineKind;
  points: P[];
  /** Drawn back to where it starts (its first point clicked to finish it): a loop. Its last point
   * is its first, and a curved one runs round through that point with no corner. */
  closed?: true;
  /** Drawn width in feet (paths, roads and streams). */
  width?: number;
  /** How much wider or narrower than `width` it is at each point (1: as wide; one per point; unset:
   * the same width all along). */
  widths?: number[];
  /** What a path or a walk is made of (unset: dirt). */
  surface?: PathSurface;
  /** Straight between its points (paths, walks, streams and roads curve through them unless set). */
  straight?: boolean;
  /** A fence: how it's built in 3D (unset: posts and rails). How tall a fence, a hedge or a power
   * line's wires are, ft (unset: the kind's usual, LINE_KINDS). */
  fenceStyle?: FenceStyle;
  fenceHeight?: number;
  /** A wall: of mortared blocks with capstones (unset: dry stone, stones stacked without mortar).
   * A dry stone wall's stone (unset: fieldstone), how much moss and lichen on it (0..1), and
   * which arrangement of stones. Its thickness is `width`, its height `fenceHeight`. */
  wallStyle?: "mortared";
  stone?: RockStone;
  moss?: number;
  lichen?: number;
  seed?: number;
  holeId?: string;
  label?: string;
  /** Out of bounds: a stream is unless set false; a road, fence or path is when true (and then
   * its red OB edge is drawn on the map). */
  ob?: boolean;
  /** A hazard (a stroke's penalty): its dashed hazard edge along it on the map. Never OB as well. */
  hazard?: boolean;
  /** Out of bounds beyond it too (the road and beyond): OB from its edge on the holes' side. */
  obBeyond?: boolean;
  /** OB and beyond: the side that is out (1: right of the way it was drawn, -1: left); unset: the
   * app's guess, away from the holes. */
  obToward?: 1 | -1;
  /** The holes it is OB for (unset: every hole it belongs to). OB and beyond starts at its edge
   * on their side. */
  obHoles?: string[];
  /** The stretches of it that are out of bounds, each from-to as fractions of it as drawn (0 its
   * start, 1 its end; unset: all of it). */
  obStretches?: [number, number][];
  /** Brought in from OpenStreetMap (replaced on re-import). */
  importSource?: "osm" | "usgs";
  /** From OpenStreetMap: what it is there (a ball field's backstop), whatever kind it's drawn as. */
  park?: ParkDetail;
}

/** Built things: drawn along a line (bridges, boardwalks, stairs, walls) or as an outline
 * (buildings, shelters, decks). Real-scale models in 3D, drawn to scale on the printed map. */
export type StructureKind = "bridge" | "boardwalk" | "stairs" | "wall" | "building" | "shelter" | "deck";
export type RoofKind = "gable" | "hip" | "flat" | "shed" | "pyramid";
/** What a building is (its usual look, size and doors). */
export type BuildingType = "house" | "garage" | "barn" | "shed" | "restrooms" | "clubhouse" | "church" | "school" | "store";
/** A building's walls: lap siding, boards (board and batten), brick, stone, stucco, metal. */
export type SidingKind = "lap" | "board" | "brick" | "stone" | "stucco" | "metal";
/** A pitched roof's covering. */
export type RoofingKind = "shingles" | "slate" | "clay" | "metal" | "shakes";
/** How high a building's floor stands: a slab on the ground, a crawl space, raised. */
export type FoundationKind = "slab" | "crawl" | "raised";
/** How many windows a building has round its walls. */
export type WindowAmount = "none" | "few" | "even" | "many";
/** Its windows: plain sashes, a grid of panes, or a grid with shutters. */
export type WindowStyle = "plain" | "grid" | "shutters";
/** Something built against a building's wall: a porch (its floor, posts and roof), a carport, a
 * deck (raised, railed, no roof) or a patio (a slab on the ground). */
export interface AddOn {
  id: string;
  kind: "porch" | "carport" | "deck" | "patio";
  /** Which wall, and its middle, ft along it from the wall's first corner. */
  wall: number;
  at: number;
  /** Ft along the wall, and out from it (set into the house: in from it). */
  width: number;
  depth: number;
  /** Its roof: the house's ("house": set into the house, under its roof, the wall set back behind
   * it), its own sloping away from the wall ("own"), or none. Unset: own for a porch or a carport,
   * none for a deck or a patio. */
  roof?: "house" | "own" | "none";
  /** Its own roof's slope, inches of rise per foot. Unset: 3 in 12. */
  pitch?: number;
  /** Its floor, ft up from the ground at the wall. Unset: a porch's and a deck's at the house's
   * floor; a carport's and a patio's a slab on the ground. */
  floor?: number;
  /** A railing round a raised floor. Unset: on where the floor is 1½ ft or more up. */
  railing?: boolean;
  /** Its open sides with no railing: 0 its end toward the wall's first corner, 1 the front, 2 its
   * other end. */
  noRail?: number[];
  /** Its steps down: on which open side (as noRail) and how far along it (0 to 1). Unset: one in
   * the middle of the front where the floor stands over the ground. */
  steps?: { side: number; at: number }[];
}
/** A door or a window put on a wall by hand. */
export interface Opening {
  id: string;
  kind: "window" | "door" | "garage";
  /** Which wall: the outline's edge from point `wall` to the next. */
  wall: number;
  /** Its middle, ft along the wall from that point. */
  at: number;
  /** Its size, ft. */
  width: number;
  height: number;
  /** A window's sill, ft above its story's floor (unset: 3). */
  sill?: number;
  /** Which story it's on, 0 the ground floor (unset: 0). */
  story?: number;
  /** A window's own style, over the building's `windowStyle` (unset: the building's). */
  style?: WindowStyle;
  /** Its own color over the building's: a window's frames, a door's or a garage door's (unset:
   * the building's). */
  color?: string;
  /** A window's shutters' own color (unset: the building's). */
  shutterColor?: string;
}
export interface StructureItem extends BaseItem {
  /** More holes it belongs to (an OB line along two fairways): with `holeId`, all of them. */
  alsoHoles?: string[];
  type: "structure";
  kind: StructureKind;
  /** Along the line from one end to the other, or the outline (plan coordinates; x, y of the item
   * is its middle). */
  points: P[];
  /** Width of a bridge, boardwalk or stairs, or a wall's thickness, ft (unset: the kind's usual). */
  width?: number;
  /** Ft (unset: the kind's usual): a building's walls, a shelter's posts, how high a deck or a
   * boardwalk stands, a bridge's deck above its banks, a wall's height. */
  height?: number;
  /** Buildings and shelters (unset: gable for a building, hip for a shelter). */
  roof?: RoofKind;
  /** The roof's slope, rise over run, as measured from the air (unset: about 6 in 12). */
  roofPitch?: number;
  /** The ridge runs across the building, between its long sides (unset: along its length). */
  ridgeAcross?: boolean;
  /** Its own colors (unset: the map's, or a building's walls and roof their own, "Natural"): the
   * roof, and a building's walls. */
  roofColor?: string;
  wallColor?: string;
  /** A building: what it is (unset: a house). */
  buildingType?: BuildingType;
  /** A building's stories (1, 1.5, 2, 3; unset: from its wall height). */
  stories?: number;
  /** A building's walls and pitched roof (unset: lap siding, shingles). */
  siding?: SidingKind;
  roofing?: RoofingKind;
  /** A building's other colors (unset: white trim and frames, a navy door, forest green shutters,
   * a stone foundation in its own colors). */
  trimColor?: string;
  frameColor?: string;
  doorColor?: string;
  shutterColor?: string;
  foundationColor?: string;
  /** One wall's own color, by its edge (over `wallColor`). */
  wallColors?: Record<number, string>;
  /** A building's floor (unset: a slab, half a foot up). */
  foundation?: FoundationKind;
  /** A building's windows round its walls, and their style (unset: even; a grid of panes). */
  windows?: WindowAmount;
  windowStyle?: WindowStyle;
  /** The wall its front door is on (unset: its longest). */
  front?: number;
  /** Doors and windows put on by hand: a wall that has some, or is in `handWalls`, keeps only those. */
  openings?: Opening[];
  /** Porches, carports, decks and patios built against its walls. */
  addOns?: AddOn[];
  /** Walls whose doors and windows are set by hand (none, if it has no openings). */
  handWalls?: number[];
  /** What the import guessed rather than found: named on its panel. */
  guessed?: ("type" | "stories" | "roof" | "colors")[];
  /** Brought in from OpenStreetMap, or (a building nobody's mapped) traced from the air: looking
   * the maps up again replaces it. */
  importSource?: "osm" | "traced" | "fema" | "lidar";
  /** From OpenStreetMap: what it is there (a shed, a water tower), whatever kind it's drawn as. */
  park?: ParkDetail;
  holeId?: string;
  label?: string;
}

export type CourseItem = TeeItem | BasketItem | MandoItem | DropZoneItem | TreeItem | AmenityItem | LabelItem | AreaItem | LineItem | StructureItem | RockItem;
export type ItemType = CourseItem["type"];

/** A hole. Its tees and baskets are items that point back to it; the order in `holes` is the
 * order of play. */
export interface Hole {
  id: string;
  /** Its number, typed in (unset: the first number free, in course order). */
  number?: number;
  /** More numbers it is played as (e.g. 12 as well as 3: "3/12"). */
  alsoNumbers?: number[];
  /** No automatic walk from this hole on to the next. */
  walkOff?: boolean;
  /** This hole's own flyover settings (over the course's). */
  flyover?: Partial<FlyoverSettings>;
  /** This hole's own tee sign settings (over the course's). */
  sign?: SignSettings;
  /** This hole's own hole page pieces (over the course's). */
  page?: { layout?: Record<string, PiecePlace>; otherTees?: OtherTees; teeFade?: number; teePads?: boolean; teeColors?: TeeLevel[]; allLengths?: boolean; lines?: LineSettings } & Pick<HolePageSettings, "others" | "fade" | "show" | "basketMark" | "basketSize" | "style" | "frame">;
  /** Shown name, e.g. "The Gauntlet" (optional). */
  name?: string;
  /** Par set by hand; unset: worked out from the hole's length, elevation and shape. */
  par?: number;
  /** Turning points of the throw line between the tee and the basket (plan coordinates). */
  doglegs: P[];
  /** Fairway width, ft (drawn along the throw line). */
  fairwayWidth: number;
  /** The fairway wider or narrower in places: its width at each of FAIRWAY_STATIONS along the
   * hole, as a share of `fairwayWidth` (unset: the same width all along). */
  fairwayShape?: number[];
  /** The fairway's middle moved off the throw line at each of FAIRWAY_STATIONS (toward the left of
   * the hole's normal, as a share of `fairwayWidth`): one side wider than the other (unset: centered). */
  fairwayShift?: number[];
  /** Where along the hole (0 the tee, 1 the basket) the fairway's width and middle are set: the
   * points `fairwayShape` and `fairwayShift` go with (unset: FAIRWAY_STATIONS). */
  fairwayStations?: number[];
  /** Draw the fairway along the throw line (off: only a drawn fairway area, or none). */
  fairway: boolean;
  /** Heavy foliage makes a hole play longer (PDGA par guidelines). Unset: worked out from the trees. */
  foliage?: "light" | "heavy";
  /** Notes for the tee sign and the hole sheet (hole rules: OB, mandos, drop zones). */
  notes?: string;
  /** A flyover made by hand: the camera's keyframes, in order (two or more; unset: flown by itself). */
  flyKeys?: FlyKey[];
  /** Where the walk to the next tee starts, moved by hand: ft from this hole's basket (unset: outside
   * the putting circle, away from the fairway, toward the next tee). */
  walkOut?: P;
  /** Where the walk from the hole before arrives, moved by hand: ft from this hole's tee (unset:
   * behind the tee). */
  walkIn?: P;
  /** The walk on to the next tee: its width (ft) and what it is made of (unset: a worn dirt trail). */
  walkWidth?: number;
  walkSurface?: PathSurface;
  /** The measured trees on this hole's fairway, tees and basket's circle cut down (true) or left
   * standing (false), whatever the course does (unset: as the course's `lidar.clearFairways`). */
  clearTrees?: boolean;
}

/** One moment of a hand-made flyover: where the camera is and what it looks at. */
export interface FlyKey {
  /** Where the camera is (plan, ft). */
  x: number;
  y: number;
  /** Its height above the ground there, ft. */
  alt: number;
  /** What it looks at (plan, ft), and how high over the ground there (unset: 3 ft). */
  lookX: number;
  lookY: number;
  lookAlt?: number;
  /** Field of view here, degrees (unset: the course's). */
  fov?: number;
  /** Seconds from the keyframe before (unset: from the distance, at the course's speed). */
  secs?: number;
}

/** How flyovers fly: on screen and in videos. */
export interface FlyoverSettings {
  /** Height above the ground, ft (higher where trees stand). */
  height: number;
  /** How fast it flies: 1 the usual pace (a hole takes 6 to 14 s), 2 twice as fast. */
  speed: number;
  /** Field of view, degrees. */
  fov: number;
  /** How far behind the tee it starts, ft. */
  behind: number;
  /** To the side of the line of play, ft (right, looking down the hole; negative: left). */
  side: number;
  /** How far down the hole it looks ahead, ft. */
  lookAhead: number;
  /** On screen (each one shown unless switched off): the hole's big title as the flight starts,
   * its badge in the corner, the marker over the basket with the distance left, the course's name;
   * in the picture, the disc's flight (the yellow arc), the line of play on the ground, the putting
   * circle, OB lines and areas, other holes' lines, and walks to the next tee. */
  title: boolean;
  badge: boolean;
  pinDistance: boolean;
  courseName: boolean;
  playLine: boolean;
  circle: boolean;
  ob: boolean;
  otherHoles: boolean;
  walks: boolean;
}

/** What a flyover can show or hide. */
export type FlyShow = "title" | "badge" | "pinDistance" | "courseName" | "playLine" | "circle" | "ob" | "otherHoles" | "walks";

/** A layout picks which tee and pin each hole uses (e.g. "Blue", long tees to B pins). */
export interface Layout {
  id: string;
  name: string;
  tee: TeeLevel;
  pin: PinPosition;
}

/** How a new area or line is drawn: point by point, a dragged rectangle or circle, or freehand. */
export type DrawShape = "points" | "box" | "circle" | "freehand" | "paint";

/** Ways to draw elevation: soft light and shadow; inked rims over darker walls; hand-drawn strokes
 * down the slopes; lit contour lines with their heights; the land in stepped layers. */
/** ("sketched", no longer offered, is read as "cliffs") */
export type ReliefLook = "shaded" | "cliffs" | "sketched" | "contours" | "terraces";
export type MapTheme = "forest" | "illustrated" | "satellite" | "topo" | "minimal" | "night";

/** A basket's mark on the printed map: side view, side view in a round badge, a pin flag, target
 * rings, or the hole number in a circle. */
export type BasketMark = "basket" | "badge" | "flag" | "target" | "number";
export type PaperSize = "letter" | "tabloid" | "18x24" | "24x36" | "36x48" | "a4" | "a3";

/** The parts of a tee sign that can be shown or left out. */
export type SignPart = "courseName" | "number" | "par" | "lengths" | "elevation" | "notes" | "courseMap" | "nextTee" | "north" | "scale" | "throwLine" | "circle" | "distances" | "holeOf" | "designer" | "legend";
/** How tee signs look (the course's, and a hole's own over them). */
/** A piece of a printout moved, sized or restyled by hand (lib/pieces): shifted by shares of the
 * page, sized times its own (about the page's corner), its lettering's font and color, its panel's
 * color, or hidden. */
export interface PiecePlace {
  /** Its heading's words (unset: the look's own; "": none), and its lettering bold or not. */
  text?: string;
  /** Its other printed words as typed, by name (unset: the look's own; "": none). */
  words?: Record<string, string>;
  bold?: boolean;
  dx?: number;
  dy?: number;
  scale?: number;
  hidden?: boolean;
  font?: string;
  color?: string;
  fill?: string;
  /** Turned about its middle, degrees clockwise; how solid it is (0 to 1); its lettering slanted. */
  rot?: number;
  opacity?: number;
  italic?: boolean;
}
/** Something put on a tee sign or hole page: text (its {hole}, {par}, {length}, {course} and
 * {name} filled in for each hole), a picture, the hole's sponsors, or a QR code. Where it was put,
 * as shares of the page (top-left corner, width); on every hole, or the holes listed. */
export interface PrintExtra {
  id: string;
  /** A panel behind its words. */
  fill?: string;
  kind: "text" | "image" | "sponsors" | "sponsor" | "qr";
  /** The sponsor a "sponsor" piece shows (only on that sponsor's holes). */
  sponsorId?: string;
  /** How solid a picture is (0..1). */
  opacity?: number;
  /** Left off the page for now (Layers' eye brings it back). */
  hidden?: boolean;
  x: number;
  y: number;
  w: number;
  text?: string;
  /** Letter size, points. */
  size?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  /** Turned about its middle, degrees clockwise. */
  rot?: number;
  align?: "start" | "middle" | "end";
  font?: string;
  /** A picture (a data URL) and its height to width. */
  src?: string;
  aspect?: number;
  /** Where a QR code takes you. */
  url?: string;
  holes?: string[];
}
/** A hole sponsor: a logo, a line of text, or both, on every hole or the holes listed. */
export interface Sponsor {
  id: string;
  name: string;
  logo?: string;
  aspect?: number;
  text?: string;
  url?: string;
  holes?: string[];
}
/** How hole pages look, and their pieces placed by hand (the course's; a hole's own over it). */
export interface HolePageSettings {
  /** The usual page, or the hole's picture across the whole page with its number (unset: usual). */
  look?: "standard" | "justhole";
  /** The other holes on the page's map: faded (unset), left out, or as clear as its own. */
  others?: "faded" | "hidden" | "shown";
  /** How much the other holes show when faded (0..1; unset 0.35). */
  fade?: number;
  /** Parts of the page's map shown or left out (unset: the throw lines shown, the distances and
   * putting circle as on the course map). */
  show?: Partial<Record<"throwLine" | "distances" | "circle", boolean>>;
  /** The tees its layout doesn't play: as clear as its own (unset), faded, or left out. */
  otherTees?: OtherTees;
  /** How much they show when faded (0..1; unset 0.35). */
  teeFade?: number;
  /** false: no tee pads drawn at all, the played one's too (its number and line stay). */
  teePads?: boolean;
  /** Choose tees: the alternate tees drawn besides the layout's own (by color; unset or empty: as the rest says). */
  teeColors?: TeeLevel[];
  /** With pads left out: the lengths still list every tee (the course map: every layout's numbers). */
  allLengths?: boolean;
  /** The pages' own throw lines (unset: the course map's). */
  lines?: LineSettings;
  /** Its own map style over the course map's (trees, light, elevation and the rest; unset: the course map's). */
  style?: OwnStyle;
  /** How its maps draw the baskets: their mark and size (unset: the course map's). */
  basketMark?: BasketMark;
  basketSize?: number;
  /** How the hole sits in its picture: what it fits, zoom, slide and turn (unset: fits every tee drawn, throw up). */
  frame?: MapFrame;
  layout?: Record<string, PiecePlace>;
  extras?: PrintExtra[];
}
/** How a printout's hole picture is framed, each unset as it starts. */
export type MapFrame = {
  /** What the picture fits: every tee drawn (unset) or the layout's own tee alone (the alternates may run off its edge). */
  fit?: "all" | "tee";
  /** Zoom over the fit (1: fits; 2: twice as close). */
  zoom?: number;
  /** Slid across and up or down, as parts of the picture's width and height (right and down positive). */
  x?: number;
  y?: number;
  /** "throw": the throw goes up (unset); "north": north up; then turned this many degrees more. */
  up?: "throw" | "north";
  turn?: number;
};
/** The tees a layout doesn't play, on a printout: as clear as its own, faded, or left out. */
export type OtherTees = "shown" | "faded" | "hidden";
/** A printout's own map style: each field set here over the course map's (null: left unset there). */
export type OwnStyle = { [K in Exclude<keyof MapStyle, "lookParts">]?: MapStyle[K] | null } & {
  /** Each part's own look, part by part (null: the style's own here, where the course map's has one). */
  lookParts?: { [P in keyof NonNullable<MapStyle["lookParts"]>]?: NonNullable<MapStyle["lookParts"]>[P] | null } | null;
};
/** How throw lines are drawn (the course map's, or a tee sign's or hole page's own: all of them
 * together, each unset as it starts). */
export type LineSettings = Pick<MapStyle, "lineLook" | "lineStyles" | "linesMeet" | "lineWeight" | "arrowLook" | "arrowSize" | "lineEnd" | "lineBends">;
export interface SignSettings {
  /** The other holes on a sign's map: faded (unset), left out, or as clear as its own. */
  others?: "faded" | "hidden" | "shown";
  /** How much the other holes show when faded (0..1). */
  fade?: number;
  /** The tees the sign's layout doesn't play (unset: shown). */
  otherTees?: OtherTees;
  /** How much they show when faded (0..1; unset 0.35). */
  teeFade?: number;
  /** false: no tee pads drawn at all (unset: drawn). */
  teePads?: boolean;
  /** Choose tees: the alternate tees drawn besides the layout's own (by color; unset or empty: as the rest says). */
  teeColors?: TeeLevel[];
  /** With pads left out: the lengths still list every tee (the course map: every layout's numbers). */
  allLengths?: boolean;
  /** The signs' own throw lines (unset: the course map's). */
  lines?: LineSettings;
  /** Its own map style over the course map's (trees, light, elevation and the rest; unset: the course map's). */
  style?: OwnStyle;
  /** How its maps draw the baskets: their mark and size (unset: the course map's). */
  basketMark?: BasketMark;
  basketSize?: number;
  /** How the hole sits in its picture: what it fits, zoom, slide and turn (unset: fits every tee drawn, throw up). */
  frame?: MapFrame;
  /** Parts shown or left out (unset: as by default). */
  show?: Partial<Record<SignPart, boolean>>;
  /** What fills a wide sign's spot under the notes (unset: the course map). */
  spot?: SignSpot;
  /** How the signs look, for the whole course (unset: the first look; lib/signLooks). */
  look?: SignLook;
  /** The sign's pieces moved, sized or restyled by hand (by piece; a hole's own over the course's). */
  layout?: Record<string, PiecePlace>;
  /** Text, pictures, sponsors and QR codes put on the signs. */
  extras?: PrintExtra[];
}
export type SignLook = "classic" | "trailhead" | "fieldguide" | "openview";
/** A wide sign's spot under the notes: the course in miniature, the green up close, the hole's
 * numbers, or nothing. */
export type SignSpot = "courseMap" | "green" | "stats" | "none";

/** What is on the course map's page besides the map, each one moved, sized, colored or hidden by
 * hand in the Design step ("map" is the map itself: moved and zoomed on the page). */
export type PageElementId = "map" | "title" | "holes" | "legend" | "north" | "scale" | "credit";
export interface PageElementStyle {
  /** Its top-left corner, as shares of the page's width and height (unset: where it goes by itself;
   * for the map: how far it is moved, as shares of the page). */
  x?: number;
  y?: number;
  /** Its size, times its own. */
  scale?: number;
  /** Turned about its middle (degrees clockwise), and how solid it is (0 to 1). */
  rot?: number;
  opacity?: number;
  hidden?: boolean;
  /** Its panel's color and how solid it is (0 none, 1 solid), and its text color. */
  bg?: string;
  bgOpacity?: number;
  ink?: string;
  /** The hole guide's columns (unset: par and each layout's length). */
  columns?: ("par" | "lengths" | "elevation" | "names")[];
  /** A heading over it (the hole guide, the legend; unset: none, or LEGEND). */
  heading?: string;
  /** The title's own font (unset: the course name font). */
  font?: string;
  /** The title's par and length (unset: shown). */
  parLength?: boolean;
}
/** Text put on the course map's page. */
export interface PageText {
  id: string;
  text: string;
  /** Top-left corner, as shares of the page. */
  x: number;
  y: number;
  /** Letter size, points (on the page as printed). */
  size: number;
  color: string;
  /** The course's lettering, or any Google font by name. */
  font?: string;
  bold?: boolean;
  italic?: boolean;
  align?: "start" | "middle" | "end";
  /** Turned about its middle (degrees clockwise), and how solid it is (0 to 1). */
  rot?: number;
  opacity?: number;
  /** A panel behind it. */
  bg?: string;
  bgOpacity?: number;
  hidden?: boolean;
}
/** A picture put on the course map's page (a logo, a sponsor's sign, a photo). */
export interface PageImage {
  id: string;
  /** The picture (a data URL). */
  src: string;
  x: number;
  y: number;
  /** Its width as a share of the page's, and its height to width. */
  w: number;
  aspect: number;
  opacity?: number;
  /** Turned about its middle, degrees clockwise. */
  rot?: number;
  hidden?: boolean;
}

/** A tee color's throw line on the course map, as set by hand (unset: the line look's own). */
/** A hole's own settings on the course map: each unset one is the map's. */
export type HoleMapStyle = {
  /** Each tee color's line on this hole, over the map's own for that color. */
  lineStyles?: Partial<Record<TeeLevel, LineStyle>>;
  lineEnd?: "circle" | "basket";
  lineBends?: "swept" | "plotted";
  /** Its putting circle drawn or not. */
  circle?: boolean;
  /** Its other tees: shown, faded or left off. */
  otherTees?: "shown" | "faded" | "hidden";
};
export interface LineStyle {
  color?: string;
  dash?: "solid" | "dashed" | "dotted";
  /** Times the look's own width. */
  width?: number;
  opacity?: number;
  outline?: "soft" | "dark" | "none";
  shadow?: boolean;
  arrow?: boolean;
  /** Its own length along it, in its color. */
  distance?: boolean;
  hidden?: boolean;
}

export interface MapStyle {
  theme: MapTheme;
  /** The course map's page: the parts moved, sized, colored or hidden by hand. */
  page?: Partial<Record<PageElementId, PageElementStyle>>;
  /** The course map stays where it is when a piece is moved or sized by hand: only pieces where they
   * go by themselves keep the course clear of them. Set by the first such move; unset (maps made
   * before 2026-11-24 and not touched since), the course keeps clear of every piece. */
  mapStays?: boolean;
  /** How the throw lines are drawn: painted (cream, warm edges, soft shadows), the same with the
   * other tees' lines in dashes (trail), or as maps first had them (unset: Classic). New courses
   * start Painted. */
  lineLook?: "painted" | "trail";
  /** The layout the course map draws as its main line (on top, with the arrow and distances), apart
   * from the layout Design is on. */
  mapLayout?: string;
  /** Each tee color's line as set by hand, over the line look's own. */
  lineStyles?: Partial<Record<TeeLevel, LineStyle>>;
  /** One hole's own settings on the course map, over the map's (by the hole's id). */
  holeStyles?: Record<string, HoleMapStyle>;
  /** Where another tee's line meets the main one: it joins it (unset) or runs alongside it. */
  linesMeet?: "alongside";
  /** Every throw line's width, times the line look's own (unset: 1). */
  lineWeight?: number;
  /** The arrowheads: their shape (unset: the look's own, a leaf in the painted looks and a triangle
   * in Classic) and their size, times the look's own (unset: 1). */
  arrowLook?: "leaf" | "triangle" | "open" | "none";
  arrowSize?: number;
  /** Where a line toward the basket stops in the painted looks: at its putting circle (unset) or
   * by the basket itself. */
  lineEnd?: "basket";
  /** A line's bends in the painted looks: swept wide, as a disc flies them (unset), or exactly
   * through each bend as it was plotted. */
  lineBends?: "plotted";
  texts?: PageText[];
  images?: PageImage[];
  /** Hills: how strongly the ground's relief shows on the map, times the automatic (0: flat). */
  reliefScale?: number;
  /** How the painted map draws the ground's shape when hill shading is on (unset: shaded). */
  reliefLook?: ReliefLook;
  /** Rocks and rock surfaces left off the painted map (they stay in 3D). */
  hideRocks?: boolean;
  /** Steep ground shows bare rock (as a cliff face) from this slope up, degrees (a new course: 40;
   * unset or 90: none, so a course made before stays as it was). */
  steepRock?: number;
  /** The stone steep ground's bare rock is (unset: as it was, the cliff's own color in 3D, and on
   * the map the nearest rock surface's stone or granite). */
  steepStone?: RockStone;
  /** Where the legend (and hole table) panel sits on the course map: its top-left corner as a
   * share of the page's width and height (unset: a free corner). */
  legendAt?: { x: number; y: number };
  /** Labels on the course map dragged on the Design page ("num:HOLE", "dist:HOLE", "name:ITEM",
   * "tag:ITEM", "text:ITEM"): moved by (dx, dy) feet on the ground, or hidden. `placed`: moved
   * from where the label goes by itself now, clear of the lines and pads (unset: from where it
   * went before labels kept clear, so a label dragged then stays where it was put). `size`: its
   * own size, times its kind's (sizes). Symbols ("am:ITEM", "mando:ITEM", "dz:ITEM") move too,
   * a leader line back to what they mark (`leader`: its own settings, over leaders); a basket
   * ("basket:ITEM") and a gate are sized or hidden, never moved off what they mark. */
  labelAt?: Record<string, { dx: number; dy: number; hidden?: boolean; placed?: boolean; size?: number; leader?: Leader }>;
  /** Leader lines from moved marks to the spots they mark, on the course map. */
  leaders?: Leader;
  /** How big each kind of label or symbol is on the course map, times as it starts ("num",
   * "dist", "name", "tag", "walk", "text", "mando", "dz", "am:KIND"; baskets: basketSize). */
  sizes?: Record<string, number>;
  /** How wide every walk to the next tee is, ft (a hole's own walk width wins; unset: 6). */
  walkWidth?: number;
  /** How tee signs look (a hole's own settings go over these). */
  sign?: SignSettings;
  /** Tee signs' and hole cards' own look (unset: dark green header, light paper, Oswald). */
  card?: { header?: string; accent?: string; paper?: string; ink?: string; font?: string };
  /** The course's logo (a small picture, as a data URL): on the scorecard. */
  logo?: string;
  /** Title block. */
  title: string;
  subtitle: string;
  /** The line under the course's name on the map and the signs (unset: "Disc golf course"; "": none). */
  tagline?: string;
  /** Tees named on the signs and hole pages by the layout played from them ("layouts": a tee color
   * one layout plays takes its name), or (unset) by their color. */
  teeNames?: "layouts";
  footer: string;
  /** Colors. */
  fairway: string;
  rough: string;
  /** Tall grass areas (unset: the grass color, lighter and straw yellow). */
  tallGrass?: string;
  ob: string;
  hazard: string;
  water: string;
  path: string;
  trees: string;
  basket: string;
  /** The baskets' band in 3D (unset: yellow, as most are). */
  basketBand?: string;
  /** How baskets are drawn on printed maps and tee signs. */
  basketMark: BasketMark;
  /** The baskets' size on the map, times their own (unset: 1). */
  basketSize?: number;
  /** Colors for regulated areas: the common map habit (red OB, purple out of play) or the PDGA
   * course marking colors (white OB, red out of play). Hazards are yellow, casual areas blue, mando
   * lines and drop zones orange in both. */
  markings: "map" | "pdga";
  /** Satellite photo strength under the drawing (0..1). */
  photo: number;
  /** Contour lines and hill shading. */
  contours: boolean;
  hillshade: boolean;
  /** Throw lines, distance labels and walking arrows to the next tee. */
  throwLines: boolean;
  distances: boolean;
  nextTee: boolean;
  /** Putting circle (10 m) around each basket. */
  circle: boolean;
  legend: boolean;
  /** The tees the map's main layout doesn't play (unset: shown). */
  otherTees?: OtherTees;
  /** How much they show when faded (0..1; unset 0.35). */
  otherTeeFade?: number;
  /** false: no tee pads drawn at all, the played one's too (unset: drawn). */
  teePads?: boolean;
  /** Choose tees: the alternate tees drawn besides the layout's own (by color; unset or empty: as the rest says). */
  teeColors?: TeeLevel[];
  /** With pads left out: the lengths still list every tee (the course map: every layout's numbers). */
  allLengths?: boolean;
  /** Which amenities get a sign on the map: the essentials only, with the comforts near the play
   * (unset), or every one. Poles, lights, flagpoles and gates are drawn as what they are. */
  amenityMarks?: "essentials" | "comforts" | "all";
  holeTable: boolean;
  north: boolean;
  scale: boolean;
  /** Lettering: "Script" sets the title in a brush script (the rest in Oswald). */
  /** The course's lettering: the app's own (Script, Oswald, Inter, Bitter) or any Google font. */
  font: string;
  /** The course's title in a font of its own (on the map and the signs; unset: `font`). */
  titleFont?: string;
  /** Forest style: where to paint woods (everywhere off the fairways, where the photo shows trees,
   * or only drawn woods and single trees). */
  forest: "everywhere" | "photo" | "woods";
  /** With measured trees: woods painted besides them (unset: only the woods drawn), where the photo
   * shows trees the survey missed or over all the open ground; never under a measured crown. */
  forestMeasured?: "everywhere" | "photo";
  /** Forest style: how thick the woods are, from a few scattered clumps (0.1) to solid canopy (1). */
  treeCover: number;
  /** The painted map's look (lib/mapLook): its style (unset: classic), and any part of it changed
   * on its own; the light: golden hour, midday or night (unset: the style's), the golden sun's
   * strength (0..1), and where the sun shines from by the compass (unset: the afternoon's). */
  mapLook?: import("./lib/mapLook").LookTheme;
  lookParts?: { [K in import("./lib/mapLook").LookPart]?: Partial<import("./lib/mapLook").LookParts[K]> };
  lightMode?: import("./lib/mapLook").LightMode;
  goldenSun?: number;
  sunFrom?: number;
  /** The 3D view's own look, apart from the printed map's (each unset: as the map has it, or for
   * the colors, the landscape's): where the sun shines from (compass degrees) and how high, how
   * dark the shadows, the leaves' color and autumn mix, the water's color. Set in the View panel's
   * Course look; the map's Light, Tree colors and Water never move it, nor it them. */
  look3d?: { landscape?: MapStyle["landscape"]; sunFrom?: number; sunHeight?: number; shadows?: number; trees?: string; treeMix?: string[]; fairway?: string; rough?: string; path?: string; paving?: string; water?: string };
  /** How paths and roads stack where they cross, bottom first (unset: dirt, gravel and wood
   * chips, paved walkways, roads and parking): on the painted map and in 3D. */
  pathOrder?: PathTier[];
  /** How the course looks to those who only view it (shared, the public page), apart from the
   * editor's own display: the ground painted (unset) or the photo, contour lines, hill shading. */
  publicView?: { ground?: "painted" | "photo"; contours?: boolean; shading?: boolean };
  /** The tee signs' and hole pages' size: the one designed (Map) and printed (Export). */
  signSize?: "18x12" | "12x18" | "18x24" | "letter" | "a4";
  holePageSize?: "letter" | "a4" | "card" | "square";
  holePage?: HolePageSettings;
  /** The course's hole sponsors (each placed on tee signs, hole pages, the scorecard or the map). */
  sponsors?: Sponsor[];
  /** The scorecard's pieces placed by hand, and what's added to it. */
  scorecard?: { layout?: Record<string, PiecePlace>; extras?: PrintExtra[]; players?: number };
  /** Pictures, QR codes and sponsors added to the course map (its text has its own list). */
  mapExtras?: PrintExtra[];
  /** The course map's frame, even on all four sides (unset: none, the map to the paper's edge). */
  frame?: "mat" | "line" | "band";
  /** Forest style: the treetops as painted maps have them (unset), or natural ones, as the 3D
   * trees are seen from above: leaf clusters with gaps between, pines in tiers of boughs. */
  treeLook?: "classic" | "natural";
  /** What the land is like (lib/landscapes): its natural colors in 3D, and on the painted map
   * when picked. Unset: a wooded park. */
  landscape?: "woods" | "park" | "pines" | "dry" | "autumn" | "desert";
  /** The woods' leaf colors tree by tree (autumn's reds and golds; empty: one color), on the map
   * and in 3D. Unset: the landscape's. */
  treeMix?: string[];
  /** How vivid autumn's leaf colours are on the map (1: as they are; less, softer; more, brighter). */
  autumnVivid?: number;
  /** Share of the woods' trees that are pines (0..1), on the map and in 3D. Unset: the landscape's
   * (and on the painted styles, the style's own). */
  conifers?: number;
  /** Light on the painted map: where the sun comes from (degrees clockwise from the top of the
   * page) and how high it is (degrees; low sun, long shadows). */
  sunAngle: number;
  sunHeight: number;
  /** How dark the shadows are (0 none, 1 deep). */
  shadows: number;
  /** Brightness and contrast adjustments (-0.5..0.5) and color strength (0 gray .. 1.5). */
  light: number;
  contrast: number;
  colorStrength: number;
  /** Painted look: tones in crisp bands (1) or blended smoothly (0). */
  paint: number;
  /** The kinds of trees the woods and measured trees grow (lib/treeMix: oak, maple, spruce…; unset:
   * oak, ash and pine). */
  treeKinds?: string[];
  /** Turn of the map on the page, degrees (0: north up). */
  rotation: number;
  /** How big labels are (1 = normal). */
  labelScale: number;
  paper: PaperSize;
  orientation: "auto" | "portrait" | "landscape";
}

export type Units = "ft" | "m";

export interface SiteInfo {
  /** How much brush and how thick, as the import last had it (lib/undergrowth). */
  brushTune?: { much: number; thick: number };
  /** The underbrush as the import found it (its level in each 10 ft block, base64), for Restore. */
  brushFound?: { bx: number; by: number; levels: string };
  /** The searched place (the middle of the imported area). */
  location: { lat: number; lon: number; label: string } | null;
  /** Real-world edges of the plan. */
  bounds: { north: number; south: number; west: number; east: number } | null;
  /** Real elevation (ft above sea level) of terrain height 0. */
  baseElevationFt: number;
  imagerySource?: string;
  /** The photo under the map: its source ("naip", "esri", a state's), when it was taken
   * (YYYY-MM-DD, or YYYY when only the year is known; `dateTo` the last day when the site takes
   * in more than one), whether the trees were in leaf, its pixel size on the ground (m) and its
   * provider's credit (for the printed map's credits; never drawn on the photo). */
  photo?: { id: string; date?: string; dateTo?: string; season?: "leaf-on" | "leaf-off" | "mixed"; metersPerPx?: number; credit?: string };
  elevationSource?: string;
  /** Trees planted by hand that came from another course sharing this ground (by id). One of
   * them no longer among the items was cut down here: sharing the ground again leaves it out. */
  sharedTrees?: string[];
  /** What the import said it brought in, as it said it then (the Site step works out its own
   * lines from the course). */
  notes?: string[];
  /** An aerial survey (LiDAR) was looked for and none covers the site. */
  noLidar?: boolean;
  /** The aerial survey couldn't be read the last time it was asked for. */
  lidarFailed?: boolean;
  /** OpenStreetMap couldn't be reached the last time it was asked. */
  osmFailed?: boolean;
  /** Holes came in from the course mapped on OpenStreetMap (its credit goes on the map). */
  holesFromOsm?: boolean;
  /** Some of the photo's map tiles were missing. */
  tilesMissing?: boolean;
}

/** A tree measured from the air: where it stands (plan ft), how tall and how far its crown
 * spreads (ft), and 1 for a conifer. */
export type LidarTree = [x: number, y: number, height: number, radius: number, conifer: 0 | 1];

export interface CourseDoc {
  version: 1;
  /** Stable name for the course library. */
  id?: string;
  /** What the painted woods are drawn from, kept when a copy gets a new id. */
  seed?: string;
  name: string;
  designer: string;
  site: SiteInfo;
  /** Plan size, ft. */
  canvas: { width: number; height: number };
  /** Terrain grid spacing, ft; heights are keyed "x,y" at grid points. */
  gridSize: number;
  /** The site's trees measured from the air (LiDAR): `removed` ones (by index) are taken out
   * wherever they stand. With `clearFairways: true`, those on fairways, tees and baskets' circles
   * are cut down too unless `kept`; unset, they stand. A hole's own `clearTrees` says so for that
   * hole alone (lib/lidar's playClearing). */
  /** `growYears`: the measured trees grown that many years (the survey is older than today);
   * `saplings: true`: young trees grown in the gaps and edges since, too (unset: none). */
  /** `bound`: measured trees that belong to woods. They stand only while a woods area covers them:
   * a wood's edge pulled in past one, or the wood deleted, takes it out; the edge pushed back
   * out over it brings it back. (A tree becomes bound the first time a woods it stood in changes
   * shape or goes; trees out on their own never do.) */
  /** `fromPhoto`: how many of the trees, the last ones, came from the summer photo where a survey
   * flown bare couldn't pick them out (lib/summerTrees). `crownSize`: every crown this much as wide,
   * in 3D and on the map (unset: as measured). */
  /** `flown`: the day the newest survey flew over the site ("2017-03-14"), where its points say
   * (unset: only the year in `source`, or no date on record). */
  lidar?: { source: string; flown?: string; trees: LidarTree[]; fromPhoto?: number; crownSize?: number; kept?: number[]; removed?: number[]; minHeight?: number; growYears?: number; saplings?: true; clearFairways?: true; bound?: number[] };
  /** Where trees were cut down by hand that have no list of their own: saplings grown since the
   * survey and the trees the app plants in woods and patches. None stands within 4 ft of one. */
  cutTrees?: P[];
  terrainHeights: Record<string, number>;
  /** The heights as measured, for the grid points the Ground tool has changed (so its Restore
   * brush can put them back). Bringing the site's ground in again clears it. */
  terrainOriginal?: Record<string, number>;
  /** Painted ground (lib/groundPaint): a material per painted square foot, keyed "i,j". */
  groundPaint: Record<string, number>;
  /** The aerial photo covering the plan (a data URL), or none. */
  background: string | null;
  holes: Hole[];
  items: CourseItem[];
  layouts: Layout[];
  activeLayout: string;
  style: MapStyle;
  units: Units;
  rules: CourseRules;
  /** How flyovers fly (unset: FLYOVER_DEFAULTS). */
  flyover?: Partial<FlyoverSettings>;
  /** Checks set aside (their ids: see SafetyIssue). */
  ignoredChecks?: string[];
}

/** Settings for the checks and the par estimate. */
export interface CourseRules {
  /** Clear distance wanted between one hole's throw line and other holes, roads and paths, ft.
   * Unset: the larger of 50 ft and 15% of the hole's length (the PDGA gives no number). */
  safetyGapFt?: number;
  /** Feet of length one foot of climb adds (PDGA par guidelines: 3). */
  elevationFactor: number;
  /** Price list for the parts list (US dollars). */
  prices: { basket: number; teePad: number; sign: number; bench: number; trash: number; kiosk: number; sleeve: number };
}

export type ToolMode =
  | "select"
  | "add-hole"
  | "add-tee"
  | "add-basket"
  | "add-mando"
  | "add-dropzone"
  | "add-tree"
  /** A rock of the kind picked (editor's rockKind), with one click. */
  | "add-rock"
  | "add-amenity"
  /** A field, court or play area at its usual size, with one click. */
  | "add-field"
  | "add-label"
  | "draw-area"
  | "draw-line"
  | "draw-structure"
  | "sculpt"
  | "measure";
