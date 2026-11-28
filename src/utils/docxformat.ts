import JSZip from 'jszip';
import { getEmbeddedLogos } from './iicLogos';

export interface FormatResult {
  blob: Blob;
  info: {
    removed?: number;
    scaled?: number;
    logosPreserved?: boolean;
    logosAdded?: string[];
    pageMarginsApplied?: boolean;
    tablesUpdated?: number;
  };
  text?: string;
  words?: number;
  images?: number;
}

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const XMLNS = 'http://www.w3.org/XML/1998/namespace';

const FONT = 'Times New Roman';
const NAVY = '244061', PINK = 'FF0066', GREEN = '336600', RED = 'FF0000';
const NOF = { createFolders: false }; // Word dislikes folder entries in zip

// ECMA-376 / ISO 29500 Strict Schema Sequences
const PPR_SCHEMA_ORDER = [
  'pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl',
  'numPr', 'suppressLineNumbers', 'pBdr', 'shd', 'tabs', 'suppressAutoHyphens',
  'kinsoku', 'wordWrap', 'overflowPunct', 'topLinePunct', 'autoSpaceDE', 'autoSpaceDN',
  'bidi', 'adjustRightInd', 'snapToGrid', 'spacing', 'ind', 'contextualSpacing',
  'mirrorIndents', 'suppressOverlap', 'jc', 'textDirection', 'textAlignment',
  'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle', 'rPr', 'sectPr', 'pPrChange'
];

const RPR_SCHEMA_ORDER = [
  'rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike',
  'outline', 'shadow', 'emboss', 'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden',
  'color', 'spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect',
  'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout',
  'specVanish', 'oMath', 'rPrChange'
];

const TCPR_SCHEMA_ORDER = [
  'cnfStyle', 'tcW', 'gridSpan', 'hMerge', 'vMerge', 'tcBorders', 'shd', 'noWrap',
  'tcMar', 'textDirection', 'tcFitText', 'vAlign', 'hideMark', 'headers', 'tcPrChange'
];

const TRPR_SCHEMA_ORDER = [
  'cnfStyle', 'divId', 'gridBefore', 'gridAfter', 'wBefore', 'wAfter', 'cantSplit',
  'trHeight', 'tblHeader', 'tblCellSpacing', 'jc', 'hidden', 'trPrChange'
];

const TBLPR_SCHEMA_ORDER = [
  'tblStyle', 'tblpPr', 'tblOverlap', 'bidiVisual', 'tblStyleRowBandSize',
  'tblStyleColBandSize', 'tblW', 'jc', 'tblCellSpacing', 'tblInd', 'tblBorders',
  'shd', 'tblLayout', 'tblCellMar', 'tblLook', 'tblCaption', 'tblDescription', 'tblPrChange'
];

function sortContainerChildren(container: Element, orderList: string[]) {
  const children = Array.from(container.childNodes).filter((n): n is Element => n.nodeType === 1);
  const sorted = [...children].sort((a, b) => {
    const idxA = orderList.indexOf(a.localName);
    const idxB = orderList.indexOf(b.localName);
    return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
  });
  sorted.forEach((c) => container.appendChild(c));
}

// DOM Helpers
const parse = (s: string) => new DOMParser().parseFromString(s, 'application/xml');
const ser = (d: Document) => {
  let xml = new XMLSerializer().serializeToString(d).replace(/^<\?xml[^>]*\?>\s*/, '');
  xml = xml.replace(/(<w:(?!document\b)[a-zA-Z0-9_-]+[^>]*?)\s+xmlns:w="http:\/\/schemas\.openxmlformats\.org\/wordprocessingml\/2006\/main"/g, '$1');
  if (!xml.match(/<w:document[^>]*\sxmlns:w="http:\/\/schemas\.openxmlformats\.org\/wordprocessingml\/2006\/main"/)) {
    xml = xml.replace('<w:document', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"');
  }
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' + xml;
};

const kids = (el: Element, tag?: string) =>
  Array.from(el.childNodes).filter(
    (n): n is Element => n.nodeType === 1 && (n as Element).namespaceURI === W && (!tag || (n as Element).localName === tag)
  );
const first = (el: Element, tag: string) => kids(el, tag)[0] || null;
const all = (el: Element, tag: string) => Array.from(el.getElementsByTagNameNS(W, tag));

const mk = (doc: Document, tag: string, attrs?: Record<string, string | number>) => {
  const e = doc.createElementNS(W, 'w:' + tag);
  if (attrs) {
    for (const k of Object.keys(attrs)) {
      e.setAttributeNS(W, 'w:' + k, String(attrs[k]));
    }
  }
  return e;
};

const removeAll = (el: Element, tag: string) => kids(el, tag).forEach((c) => el.removeChild(c));
const text = (p: Element) => all(p, 't').map((t) => t.textContent).join('');
const hasImg = (p: Element) => all(p, 'drawing').length > 0 || all(p, 'pict').length > 0;
const inTable = (p: Element) => {
  for (let a: Node | null = p.parentNode; a; a = a.parentNode) {
    if ((a as Element).localName === 'tc' && (a as Element).namespaceURI === W) return true;
  }
  return false;
};
const inLink = (r: Element) => {
  for (let a: Node | null = r.parentNode; a; a = a.parentNode) {
    if ((a as Element).localName === 'hyperlink' && (a as Element).namespaceURI === W) return true;
  }
  return false;
};
const preserve = (t: Element) => t.setAttributeNS(XMLNS, 'xml:space', 'preserve');

function setFonts(rpr: Element, doc: Document) {
  removeAll(rpr, 'rFonts');
  const f = mk(doc, 'rFonts', { ascii: FONT, hAnsi: FONT, eastAsia: FONT, cs: FONT });
  rpr.insertBefore(f, rpr.firstChild);
}

function setSize(rpr: Element, doc: Document, halfPt: number) {
  removeAll(rpr, 'sz');
  removeAll(rpr, 'szCs');
  rpr.appendChild(mk(doc, 'sz', { val: halfPt }));
  rpr.appendChild(mk(doc, 'szCs', { val: halfPt }));
}

function bold(rpr: Element, doc: Document, on: boolean = true) {
  removeAll(rpr, 'b');
  removeAll(rpr, 'bCs');
  if (on) {
    rpr.appendChild(mk(doc, 'b'));
    rpr.appendChild(mk(doc, 'bCs'));
  }
}

function colour(rpr: Element, doc: Document, hex: string | null) {
  removeAll(rpr, 'color');
  if (hex) {
    rpr.appendChild(mk(doc, 'color', { val: hex }));
  }
}

// Structural Heading Matchers
const TITLE_MATCH = [/PSG\s+COLLEGE\s+OF\s+ARTS/i];
const CENTRE_MATCH = [/Centre\s+for\s+Innovation/i, /Center\s+for\s+Innovation/i, /\bCII[&E]{1,2}\b/i];
const IIC_MATCH = [/INSTITUTION['’S\s]+INNOVATION\s+COUNCIL/i];
const DEPT_MATCH = [/^(DEPARTMENT|PROGRAMME|BRANCH)\b/i, /DEPARTMENT\s+NAME/i, /Programme\s+Title/i, /Name\s+of\s+the\s+Department/i];
const EVENT_MATCH = [/Title\s+of\s+the\s+Event/i, /Event\s+Title/i, /Programme\s+Title/i, /Activity\s+Title/i, /Name\s+of\s+the\s+Activity/i];

const MAIN_HEADINGS = [
  /^([A-Z0-9IVX]+[\.\:\)\-]\s*)?(Event\s+Report|Report\s+of\s+the\s+Event|Activity\s+Report|Program\s+Report|Summary\s+Report)/i,
  /^([A-Z0-9IVX]+[\.\:\)\-]\s*)?(Outcomes?\s+of\s+the\s+Activity|Learning\s+Outcomes?|Expected\s+Outcomes?)/i,
  /^([A-Z0-9IVX]+[\.\:\)\-]\s*)?(Supportive\s+Documents?|Supporting\s+Documents?|Enclosures?)/i,
  /^([A-Z0-9IVX]+[\.\:\)\-]\s*)?(Three\s+to\s+four\s+)?(Geo[\s\-]?tagged\s+Photos?|Photographs?|Photos?)/i,
  /^([A-Z0-9IVX]+[\.\:\)\-]\s*)?(Social\s+Media\s+Links?|Web\s+Links?)/i
];

const SUB_HEADINGS = [
  /^(Expert[\/\s]*Speakers?|Resource\s+Person|Speaker\s+Details|Speaker\s+Profile|Resource\s+Person\s+Profile|Details\s+of\s+(all\s+the\s+)?Experts?|Brief\s+Description\s+of\s+the\s+Resource\s+Person|Speaker\s+Biodata)/i,
  /^Objectives?(\s+of\s+the\s+activity)?/i,
  /^Benefits?(\s+of\s+the\s+activity)?/i,
  /^(Brief\s+Description|Key\s+Highlights|Program\s+Summary|Executive\s+Summary|About\s+the\s+Event)/i,
  /^(Feedback|Reflection|Participant\s+Feedback|Students?\s+Feedback)/i,
  /^(Organi[sz]ing\s+Team|Coordinators?|Faculty\s+In[\-\s]?charge|Organi[sz]ed\s+By)/i,
  /^(Permission\s+Letter|Approval\s+Letter|Circular|Invitation)/i,
  /^(Poster|Flyer|Brochure)(\s+of\s+the\s+Event)?/i,
  /^(Participant\s+Attendance|Attendance\s+List|Attendance\s+Details|List\s+of\s+Participants|Beneficiaries)/i,
  /^(Photographs?|Event\s+Photos?|Geo[\-\s]?tagged\s+Photos?|Gallery)(\s+of\s+the\s+Event)?/i,
  /^(Key\s+Topics\s+Covered|Session\s+Details|Schedule|Agenda)/i,
  /^Target\s+Audience/i,
  /^Mode\s+of\s+Conduct/i
];

const DETAILS_MATCH = [/^(Date|Time|Duration|Activity\s+Category|Theme|Activity\s+(Lead|Led)\s+By|Level\s+of\s+the\s+Activity|Mode|Venue)\s*[\:\-]/i];
const DETAIL_RED_STR = 'Date|Time|Internal|External|Duration|Mode';
const DETAIL_BLACK_STR = 'Activity Category|Theme of the Event|Theme|Activity Lead By|Activity Led by|Level of the Activity';

const matchAny = (pats: RegExp[], str: string) => pats.some((re) => re.test(str.trim()));

function isLikelyCustomHeading(p: Element, t: string): boolean {
  const s = t.trim();
  if (!s || s.length > 90 || inTable(p)) return false;
  if (/[\.\,\;\?\!]$/.test(s)) return false;
  const isNumbered = /^([A-Z0-9IVX]+[\.\:\)\-]\s+)[A-Z]/i.test(s);
  const runs = all(p, 'r').filter((r) => text(r).trim());
  const isAllBold =
    runs.length > 0 &&
    runs.every((r) => {
      const rp = first(r, 'rPr');
      return rp && first(rp, 'b') && (!rp.getAttributeNS(W, 'val') || rp.getAttributeNS(W, 'val') !== '0');
    });
  return isNumbered || isAllBold;
}

/**
 * 6. LOGO HANDLING: Detects existing PSGCAS and IIC logos at the top of the document.
 */
export async function detectInstitutionalLogos(
  zip: JSZip,
  doc: Document
): Promise<{ hasPsg: boolean; hasIic: boolean; count: number }> {
  let hasPsg = false;
  let hasIic = false;
  let count = 0;

  // 1. Check all header XML files for images
  for (const path of Object.keys(zip.files)) {
    if (path.startsWith('word/header') && path.endsWith('.xml')) {
      const xml = await zip.file(path)!.async('string');
      if (xml.includes('<w:drawing') || xml.includes('<w:pict') || xml.includes('<v:shape')) {
        // Look up corresponding rels
        const relsPath = 'word/_rels/' + path.split('/').pop() + '.rels';
        if (zip.file(relsPath)) {
          const relsXml = await zip.file(relsPath)!.async('string');
          if (/psg|college|crest/i.test(relsXml)) hasPsg = true;
          if (/iic|innovation|council/i.test(relsXml)) hasIic = true;
        }
        count++;
      }
    }
  }

  // 2. Check document.xml top 10 paragraphs for images
  const body = doc.getElementsByTagNameNS(W, 'body')[0];
  if (body) {
    const topParas = kids(body, 'p').slice(0, 10);
    const relsFile = zip.file('word/_rels/document.xml.rels');
    let relsXml = '';
    if (relsFile) {
      relsXml = await relsFile.async('string');
    }

    for (const p of topParas) {
      const drawings = all(p, 'drawing');
      for (const dr of drawings) {
        count++;
        // Check positioning or aspect ratio
        const anchor = dr.getElementsByTagNameNS(WP, 'anchor')[0];
        const inline = dr.getElementsByTagNameNS(WP, 'inline')[0];
        const ext = dr.getElementsByTagNameNS(WP, 'extent')[0];
        const cx = ext ? +(ext.getAttribute('cx') || 0) : 0;
        const cy = ext ? +(ext.getAttribute('cy') || 0) : 0;
        const aspect = cy > 0 ? cx / cy : 1;

        if (anchor) {
          const posH = anchor.getElementsByTagNameNS(WP, 'positionH')[0];
          const align = posH?.getElementsByTagNameNS(WP, 'align')[0]?.textContent || '';
          const posOffset = +(posH?.getElementsByTagNameNS(WP, 'posOffset')[0]?.textContent || '0');

          if (align === 'left' || posOffset < 3000000 || aspect < 1.3) {
            hasPsg = true;
          }
          if (align === 'right' || posOffset > 3000000 || aspect > 1.6) {
            hasIic = true;
          }
        } else if (inline) {
          if (aspect < 1.3) hasPsg = true;
          if (aspect > 1.6) hasIic = true;
        }

        // Check blip embed rels
        const blips = dr.getElementsByTagNameNS(A, 'blip');
        for (const b of Array.from(blips)) {
          const rid = b.getAttributeNS(R, 'embed');
          if (rid && relsXml) {
            const relMatch = new RegExp(`Id="${rid}"[^>]*Target="([^"]+)"`, 'i').exec(relsXml);
            if (relMatch) {
              const target = relMatch[1].toLowerCase();
              if (target.includes('image2') || target.includes('psg')) hasPsg = true;
              if (target.includes('image1') || target.includes('iic')) hasIic = true;
            }
          }
        }
      }
    }

    // Also check if top table exists (which might be a borderless logo table)
    const topTables = kids(body, 'tbl').slice(0, 1);
    for (const tbl of topTables) {
      if (all(tbl, 'drawing').length >= 2) {
        hasPsg = true;
        hasIic = true;
        count += 2;
      }
    }
  }

  // If both logos are present, count is at least 2
  if (count >= 2 && (!hasPsg || !hasIic)) {
    hasPsg = true;
    hasIic = true;
  }

  return { hasPsg, hasIic, count };
}

/**
 * Inserts missing institutional logos using a predictable, borderless Word table.
 */
async function insertMissingLogosIfNeeded(
  zip: JSZip,
  doc: Document,
  hasPsg: boolean,
  hasIic: boolean
): Promise<string[]> {
  if (hasPsg && hasIic) {
    // Both exist: rule 3: "If both exist, do not insert anything."
    return [];
  }

  const body = doc.getElementsByTagNameNS(W, 'body')[0];
  if (!body) return [];

  const relsPath = 'word/_rels/document.xml.rels';
  let relsDoc: Document;
  let relsXml = '';
  const relsFile = zip.file(relsPath);
  if (relsFile) {
    relsXml = await relsFile.async('string');
    relsDoc = parse(relsXml);
  } else {
    relsDoc = parse('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>');
  }

  const added: string[] = [];
  const logos = getEmbeddedLogos();

  // Find next available relationship ID
  let nextIdNum = 1;
  const relEls = Array.from(relsDoc.documentElement.childNodes).filter((n): n is Element => n.nodeType === 1);
  relEls.forEach((r) => {
    const id = r.getAttribute('Id') || '';
    const m = id.match(/\d+/);
    if (m) {
      const num = parseInt(m[0], 10);
      if (num >= nextIdNum) nextIdNum = num + 1;
    }
  });

  const addRelationship = (targetFile: string): string => {
    const id = 'rIdLogo' + nextIdNum++;
    const rel = relsDoc.createElementNS('http://schemas.openxmlformats.org/package/2006/relationships', 'Relationship');
    rel.setAttribute('Id', id);
    rel.setAttribute('Type', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image');
    rel.setAttribute('Target', 'media/' + targetFile);
    relsDoc.documentElement.appendChild(rel);
    return id;
  };

  // Ensure [Content_Types].xml has png and jpeg defaults
  const ctFile = zip.file('[Content_Types].xml');
  if (ctFile) {
    let ct = await ctFile.async('string');
    if (!ct.includes('Extension="png"') && !ct.includes('Extension="PNG"')) {
      ct = ct.replace('<Types ', '<Types><Default Extension="png" ContentType="image/png"/>');
    }
    if (!ct.includes('Extension="jpeg"') && !ct.includes('Extension="JPEG"')) {
      ct = ct.replace('<Types ', '<Types><Default Extension="jpeg" ContentType="image/jpeg"/>');
    }
    zip.file('[Content_Types].xml', ct, NOF);
  }

  let psgRelId = '';
  if (!hasPsg) {
    zip.file('word/media/iic_logo_psgcas.jpeg', logos.psg, NOF);
    psgRelId = addRelationship('iic_logo_psgcas.jpeg');
    added.push('psg');
  }

  let iicRelId = '';
  if (!hasIic) {
    zip.file('word/media/iic_logo_national.png', logos.iic, NOF);
    iicRelId = addRelationship('iic_logo_national.png');
    added.push('iic');
  }

  zip.file(relsPath, ser(relsDoc), NOF);

  // Helper to create an inline picture run
  const createInlinePicRun = (relId: string, name: string, cx: number, cy: number, picId: number) => {
    const r = mk(doc, 'r');
    const rpr = mk(doc, 'rPr');
    rpr.appendChild(mk(doc, 'noProof'));
    sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
    r.appendChild(rpr);

    const drawing = mk(doc, 'drawing');
    const inline = doc.createElementNS(WP, 'wp:inline');
    inline.setAttribute('distT', '0');
    inline.setAttribute('distB', '0');
    inline.setAttribute('distL', '0');
    inline.setAttribute('distR', '0');

    const extent = doc.createElementNS(WP, 'wp:extent');
    extent.setAttribute('cx', String(cx));
    extent.setAttribute('cy', String(cy));
    inline.appendChild(extent);

    const effectExtent = doc.createElementNS(WP, 'wp:effectExtent');
    effectExtent.setAttribute('l', '0');
    effectExtent.setAttribute('t', '0');
    effectExtent.setAttribute('r', '0');
    effectExtent.setAttribute('b', '0');
    inline.appendChild(effectExtent);

    const docPr = doc.createElementNS(WP, 'wp:docPr');
    docPr.setAttribute('id', String(picId));
    docPr.setAttribute('name', name);
    inline.appendChild(docPr);

    const cNvGraphicFramePr = doc.createElementNS(WP, 'wp:cNvGraphicFramePr');
    const graphicFrameLocks = doc.createElementNS(A, 'a:graphicFrameLocks');
    graphicFrameLocks.setAttribute('noChangeAspect', '1');
    cNvGraphicFramePr.appendChild(graphicFrameLocks);
    inline.appendChild(cNvGraphicFramePr);

    const graphic = doc.createElementNS(A, 'a:graphic');
    const graphicData = doc.createElementNS(A, 'a:graphicData');
    graphicData.setAttribute('uri', 'http://schemas.openxmlformats.org/drawingml/2006/picture');

    const pic = doc.createElementNS('http://schemas.openxmlformats.org/drawingml/2006/picture', 'pic:pic');
    const nvPicPr = doc.createElementNS('http://schemas.openxmlformats.org/drawingml/2006/picture', 'pic:nvPicPr');
    const cNvPr = doc.createElementNS('http://schemas.openxmlformats.org/drawingml/2006/picture', 'pic:cNvPr');
    cNvPr.setAttribute('id', String(picId));
    cNvPr.setAttribute('name', name);
    nvPicPr.appendChild(cNvPr);
    const cNvPicPr = doc.createElementNS('http://schemas.openxmlformats.org/drawingml/2006/picture', 'pic:cNvPicPr');
    nvPicPr.appendChild(cNvPicPr);
    pic.appendChild(nvPicPr);

    const blipFill = doc.createElementNS('http://schemas.openxmlformats.org/drawingml/2006/picture', 'pic:blipFill');
    const blip = doc.createElementNS(A, 'a:blip');
    blip.setAttributeNS(R, 'r:embed', relId);
    blipFill.appendChild(blip);
    const stretch = doc.createElementNS(A, 'a:stretch');
    stretch.appendChild(doc.createElementNS(A, 'a:fillRect'));
    blipFill.appendChild(stretch);
    pic.appendChild(blipFill);

    const spPr = doc.createElementNS('http://schemas.openxmlformats.org/drawingml/2006/picture', 'pic:spPr');
    const xfrm = doc.createElementNS(A, 'a:xfrm');
    const off = doc.createElementNS(A, 'a:off');
    off.setAttribute('x', '0');
    off.setAttribute('y', '0');
    xfrm.appendChild(off);
    const extEl = doc.createElementNS(A, 'a:ext');
    extEl.setAttribute('cx', String(cx));
    extEl.setAttribute('cy', String(cy));
    xfrm.appendChild(extEl);
    spPr.appendChild(xfrm);

    const prstGeom = doc.createElementNS(A, 'a:prstGeom');
    prstGeom.setAttribute('prst', 'rect');
    prstGeom.appendChild(doc.createElementNS(A, 'a:avLst'));
    spPr.appendChild(prstGeom);
    pic.appendChild(spPr);

    graphicData.appendChild(pic);
    graphic.appendChild(graphicData);
    inline.appendChild(graphic);
    drawing.appendChild(inline);
    r.appendChild(drawing);

    return r;
  };

  // Dimensions: PSGCAS (0.80in x 0.86in = 731520 x 786384), IIC (1.10in x 0.52in = 1005840 x 475488)
  const psgCx = 731520, psgCy = 786384;
  const iicCx = 1005840, iicCy = 475488;

  // If BOTH are missing, replace letterhead with a 3-column borderless table
  if (!hasPsg && !hasIic) {
    const ps = kids(body, 'p');
    // Find letterhead paragraphs (College Name, Centre Name, IIC)
    let p0Idx = ps.findIndex((p) => matchAny(TITLE_MATCH, text(p)));
    if (p0Idx === -1) p0Idx = 0;

    const p0 = ps[p0Idx];
    const p1 = ps[p0Idx + 1];
    const p2 = ps[p0Idx + 2];

    const tbl = mk(doc, 'tbl');
    const tblPr = mk(doc, 'tblPr');
    tblPr.appendChild(mk(doc, 'tblW', { w: 9746, type: 'dxa' }));
    tblPr.appendChild(mk(doc, 'jc', { val: 'center' }));
    const tblBorders = mk(doc, 'tblBorders');
    ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].forEach((b) => {
      tblBorders.appendChild(mk(doc, b, { val: 'none', sz: 0, space: 0, color: 'auto' }));
    });
    tblPr.appendChild(tblBorders);
    sortContainerChildren(tblPr, TBLPR_SCHEMA_ORDER);
    tbl.appendChild(tblPr);

    const tblGrid = mk(doc, 'tblGrid');
    tblGrid.appendChild(mk(doc, 'gridCol', { w: 1600 }));
    tblGrid.appendChild(mk(doc, 'gridCol', { w: 6546 }));
    tblGrid.appendChild(mk(doc, 'gridCol', { w: 1600 }));
    tbl.appendChild(tblGrid);

    const tr = mk(doc, 'tr');
    const trPr = mk(doc, 'trPr');
    trPr.appendChild(mk(doc, 'cantSplit'));
    sortContainerChildren(trPr, TRPR_SCHEMA_ORDER);
    tr.appendChild(trPr);

    // Left Cell: PSGCAS Logo
    const tcLeft = mk(doc, 'tc');
    const tcPrLeft = mk(doc, 'tcPr');
    tcPrLeft.appendChild(mk(doc, 'tcW', { w: 1600, type: 'dxa' }));
    tcPrLeft.appendChild(mk(doc, 'vAlign', { val: 'center' }));
    sortContainerChildren(tcPrLeft, TCPR_SCHEMA_ORDER);
    tcLeft.appendChild(tcPrLeft);
    const pLeft = mk(doc, 'p');
    const pprLeft = mk(doc, 'pPr');
    pprLeft.appendChild(mk(doc, 'jc', { val: 'left' }));
    pprLeft.appendChild(mk(doc, 'spacing', { before: 0, after: 0, line: 240, lineRule: 'auto' }));
    sortContainerChildren(pprLeft, PPR_SCHEMA_ORDER);
    pLeft.appendChild(pprLeft);
    pLeft.appendChild(createInlinePicRun(psgRelId, 'PSGCAS Logo', psgCx, psgCy, 9001));
    tcLeft.appendChild(pLeft);
    tr.appendChild(tcLeft);

    // Middle Cell: Letterhead Text
    const tcMid = mk(doc, 'tc');
    const tcPrMid = mk(doc, 'tcPr');
    tcPrMid.appendChild(mk(doc, 'tcW', { w: 6546, type: 'dxa' }));
    tcPrMid.appendChild(mk(doc, 'vAlign', { val: 'center' }));
    sortContainerChildren(tcPrMid, TCPR_SCHEMA_ORDER);
    tcMid.appendChild(tcPrMid);

    // Move or format p0, p1, p2 inside tcMid
    const letterheadParas = [p0, p1, p2].filter(Boolean);
    letterheadParas.forEach((p) => {
      p.parentNode?.removeChild(p);
      tcMid.appendChild(p);
    });
    tr.appendChild(tcMid);

    // Right Cell: IIC Logo
    const tcRight = mk(doc, 'tc');
    const tcPrRight = mk(doc, 'tcPr');
    tcPrRight.appendChild(mk(doc, 'tcW', { w: 1600, type: 'dxa' }));
    tcPrRight.appendChild(mk(doc, 'vAlign', { val: 'center' }));
    sortContainerChildren(tcPrRight, TCPR_SCHEMA_ORDER);
    tcRight.appendChild(tcPrRight);
    const pRight = mk(doc, 'p');
    const pprRight = mk(doc, 'pPr');
    pprRight.appendChild(mk(doc, 'jc', { val: 'right' }));
    pprRight.appendChild(mk(doc, 'spacing', { before: 0, after: 0, line: 240, lineRule: 'auto' }));
    sortContainerChildren(pprRight, PPR_SCHEMA_ORDER);
    pRight.appendChild(pprRight);
    pRight.appendChild(createInlinePicRun(iicRelId, 'IIC Logo', iicCx, iicCy, 9002));
    tcRight.appendChild(pRight);
    tr.appendChild(tcRight);

    tbl.appendChild(tr);

    // Insert table at the beginning of the body
    body.insertBefore(tbl, body.firstChild);
  } else {
    // Only one logo is missing: insert it into the top paragraph beside the letterhead
    const topP = kids(body, 'p').find((p) => matchAny(TITLE_MATCH, text(p))) || kids(body, 'p')[0];
    if (topP) {
      if (!hasPsg && psgRelId) {
        const r = createInlinePicRun(psgRelId, 'PSGCAS Logo', psgCx, psgCy, 9001);
        topP.insertBefore(r, topP.firstChild);
      }
      if (!hasIic && iicRelId) {
        const r = createInlinePicRun(iicRelId, 'IIC Logo', iicCx, iicCy, 9002);
        topP.appendChild(r);
      }
    }
  }

  return added;
}

/**
 * 3. DETAILS BLOCK FORMATTING:
 * Formats Date, Time, Internal, External, Duration, Mode, Activity Category, etc.
 * Handles two-column tab alignment.
 */
function formatDetailsBlock(p: Element, doc: Document) {
  let ppr = first(p, 'pPr');
  if (!ppr) {
    ppr = mk(doc, 'pPr');
    p.insertBefore(ppr, p.firstChild);
  }

  // 1. Consolidate full text across runs
  const runs = all(p, 'r');
  let fullText = '';
  runs.forEach((r) => {
    Array.from(r.childNodes).forEach((n) => {
      if (n.nodeType === 1) {
        if ((n as Element).localName === 't') fullText += n.textContent;
        else if ((n as Element).localName === 'tab') fullText += '\t';
      }
    });
  });

  const ALL_LABELS = [
    'Date', 'Time', 'Internal', 'External', 'Duration', 'Mode',
    'Activity Category', 'Theme of the Event', 'Theme', 'Activity Lead By', 'Activity Led By', 'Activity Led by',
    'Level of the Activity'
  ];
  const RED_LABELS = ['Date', 'Time', 'Internal', 'External', 'Duration', 'Mode'];

  // Check if paragraph contains any details label
  const hasLabel = new RegExp('\\b(' + ALL_LABELS.join('|') + ')\\s*[:\\-]', 'i').test(fullText);
  if (!hasLabel) return false;

  // 2. Replace multiple space separation before second column (Internal/External/Mode) with a single tab
  let isTwoCol = false;
  if (/\s{2,}(?=(Internal|External|Mode)\s*[:\-])/i.test(fullText)) {
    fullText = fullText.replace(/\s{2,}(?=(Internal|External|Mode)\s*[:\-])/i, '\t');
    isTwoCol = true;
  } else if (fullText.includes('\t')) {
    isTwoCol = true;
  }

  // Set fixed tab stop at 4320 twips (3.0 inches) for consistent alignment
  if (isTwoCol) {
    removeAll(ppr, 'tabs');
    const tabs = mk(doc, 'tabs');
    tabs.appendChild(mk(doc, 'tab', { val: 'left', pos: 4320 }));
    ppr.appendChild(tabs);
  }

  // Set paragraph properties: left alignment, clean spacing, no indent
  removeAll(ppr, 'jc');
  removeAll(ppr, 'spacing');
  removeAll(ppr, 'ind');
  ppr.appendChild(mk(doc, 'jc', { val: 'left' }));
  ppr.appendChild(mk(doc, 'spacing', { before: 0, after: 60, line: 276, lineRule: 'auto' }));
  ppr.appendChild(mk(doc, 'ind', { left: 0, right: 0 }));
  sortContainerChildren(ppr, PPR_SCHEMA_ORDER);

  // 3. Clear existing runs and rebuild with exact formatting
  runs.forEach((r) => p.removeChild(r));

  const tabSegments = fullText.split('\t');
  tabSegments.forEach((segment, segIdx) => {
    if (segIdx > 0) {
      const tabR = mk(doc, 'r');
      tabR.appendChild(mk(doc, 'tab'));
      p.appendChild(tabR);
    }

    const labelRegex = new RegExp('^\\s*(' + ALL_LABELS.join('|') + ')\\s*[:\\-]', 'i');
    const m = segment.match(labelRegex);
    if (m) {
      const labelText = m[0];
      const valText = segment.slice(m[0].length);
      const labelKey = m[1].toLowerCase();

      const isRed = RED_LABELS.some((l) => l.toLowerCase() === labelKey);
      const isMode = labelKey === 'mode';

      // Label run: bold red for Date/Time/Internal/External/Duration/Mode; bold black for others
      const labelR = mk(doc, 'r');
      const labelRPr = mk(doc, 'rPr');
      setFonts(labelRPr, doc);
      bold(labelRPr, doc, true);
      if (isRed) colour(labelRPr, doc, RED);
      setSize(labelRPr, doc, 24); // 12 pt
      sortContainerChildren(labelRPr, RPR_SCHEMA_ORDER);
      labelR.appendChild(labelRPr);

      const labelT = mk(doc, 't');
      preserve(labelT);
      labelT.textContent = labelText;
      labelR.appendChild(labelT);
      p.appendChild(labelR);

      // Value run: bold black for red labels (except Mode), regular black for Mode and black labels
      const valR = mk(doc, 'r');
      const valRPr = mk(doc, 'rPr');
      setFonts(valRPr, doc);
      const isValBold = isRed && !isMode;
      if (isValBold) {
        bold(valRPr, doc, true);
      }
      setSize(valRPr, doc, 24); // 12 pt
      sortContainerChildren(valRPr, RPR_SCHEMA_ORDER);
      valR.appendChild(valRPr);

      const valT = mk(doc, 't');
      preserve(valT);
      valT.textContent = valText;
      valR.appendChild(valT);
      p.appendChild(valR);
    } else {
      // Normal text inside segment
      const r = mk(doc, 'r');
      const rpr = mk(doc, 'rPr');
      setFonts(rpr, doc);
      setSize(rpr, doc, 24);
      sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
      r.appendChild(rpr);

      const t = mk(doc, 't');
      preserve(t);
      t.textContent = segment;
      r.appendChild(t);
      p.appendChild(r);
    }
  });

  return true;
}

/**
 * Normalizes all runs in headers, footers, and styles to Times New Roman.
 */
async function standardizeStylesAndHeaders(zip: JSZip) {
  for (const path of Object.keys(zip.files)) {
    if (path.startsWith('word/header') || path.startsWith('word/footer')) {
      if (path.endsWith('.xml')) {
        const xml = await zip.file(path)!.async('string');
        const d = parse(xml);
        if (d.getElementsByTagName('parsererror').length === 0) {
          all(d.documentElement, 'r').forEach((r) => {
            let rpr = first(r, 'rPr');
            if (!rpr) {
              rpr = mk(d, 'rPr');
              r.insertBefore(rpr, r.firstChild);
            }
            setFonts(rpr, d);
            sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
          });
          zip.file(path, ser(d), NOF);
        }
      }
    }
  }

  // Styles.xml default font normalization
  const styleFile = zip.file('word/styles.xml');
  if (styleFile) {
    try {
      const sXml = await styleFile.async('string');
      const sd = parse(sXml);
      if (sd.getElementsByTagName('parsererror').length === 0) {
        all(sd.documentElement, 'rPr').forEach((rpr) => {
          if (first(rpr, 'rFonts')) setFonts(rpr, sd);
        });
        const rPrDefault = sd.getElementsByTagNameNS(W, 'rPrDefault')[0];
        if (rPrDefault) {
          let rpr = first(rPrDefault, 'rPr');
          if (!rpr) {
            rpr = mk(sd, 'rPr');
            rPrDefault.appendChild(rpr);
          }
          setFonts(rpr, sd);
          setSize(rpr, sd, 24);
          sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
        }
        zip.file('word/styles.xml', ser(sd), NOF);
      }
    } catch (e) {
      console.warn('Styles font normalization skipped:', e);
    }
  }
}

/**
 * Unified IIC Formatting Engine:
 * Implements the single fixed formatting system following rules 1 to 6.
 */
async function applyUnifiedIicFormatting(doc: Document, zip: JSZip) {
  const body = doc.getElementsByTagNameNS(W, 'body')[0];
  if (!body) return { scaled: 0, removed: 0, tablesUpdated: 0 };

  let scaled = 0;
  let removed = 0;
  let tablesUpdated = 0;

  // 1. Detect existing logos before modifying layout
  const logoInfo = await detectInstitutionalLogos(zip, doc);

  // 2. Insert missing logos if needed (borderless table or beside letterhead)
  const logosAdded = await insertMissingLogosIfNeeded(zip, doc, logoInfo.hasPsg, logoInfo.hasIic);

  // State tracking for letterhead progression
  let afterIic = false;
  let eventTitleDone = false;

  // 3. Process each paragraph
  for (const p of all(body, 'p')) {
    if (!p.parentNode) continue;
    const t = text(p);
    const trimmed = t.trim();
    const hasImage = hasImg(p);
    const hasBreak = all(p, 'br').length > 0 || all(p, 'sectPr').length > 0;

    // Rule 4: Remove empty paragraphs used only as unnecessary spacers
    if (!inTable(p) && !trimmed && !hasImage && !hasBreak) {
      p.parentNode.removeChild(p);
      removed++;
      continue;
    }

    let ppr = first(p, 'pPr');
    if (!ppr) {
      ppr = mk(doc, 'pPr');
      p.insertBefore(ppr, p.firstChild);
    }

    const sty = first(ppr, 'pStyle');
    const sid = sty ? (sty.getAttributeNS(W, 'val') || '') : '';

    // Determine classification of paragraph
    let kind: 'title' | 'centre' | 'iic' | 'dept' | 'event' | 'main' | 'sub' | 'details' | 'image' | 'caption' | 'body' = 'body';

    if (inTable(p)) {
      kind = 'body';
    } else if (matchAny(TITLE_MATCH, t)) {
      kind = 'title';
    } else if (matchAny(CENTRE_MATCH, t)) {
      kind = 'centre';
    } else if (matchAny(IIC_MATCH, t)) {
      kind = 'iic';
    } else if (matchAny(DEPT_MATCH, t)) {
      kind = 'dept';
    } else if (matchAny(EVENT_MATCH, t)) {
      kind = 'event';
    } else if (matchAny(DETAILS_MATCH, t)) {
      kind = 'details';
    } else if (matchAny(MAIN_HEADINGS, t) || /^Heading\s*1$/i.test(sid)) {
      kind = 'main';
    } else if (matchAny(SUB_HEADINGS, t) || /^Heading\s*[234]$/i.test(sid) || isLikelyCustomHeading(p, t)) {
      kind = 'sub';
    } else if (hasImage && !trimmed) {
      kind = 'image';
    } else if (/caption/i.test(sid) || /^Fig(ure)?\.?\s*\d+/i.test(trimmed)) {
      kind = 'caption';
    } else if (hasImage) {
      kind = 'image';
    }

    if (kind === 'iic') afterIic = true;
    else if (afterIic && !eventTitleDone && trimmed && (kind === 'body' || kind === 'dept')) {
      if (matchAny(DEPT_MATCH, t)) {
        kind = 'dept';
      } else {
        kind = 'event';
        eventTitleDone = true;
      }
    }
    if (kind === 'event') eventTitleDone = true;
    if (kind === 'main' || kind === 'details') afterIic = false;

    // Apply specific styles per classification
    const isLetterhead = ['title', 'centre', 'iic', 'dept', 'event'].includes(kind);
    const isHeading = ['main', 'sub'].includes(kind);

    // Paragraph Alignment:
    // - Body paragraphs: justified
    // - Headings: left aligned
    // - Letterhead & Event title: centre aligned
    // - Image & Caption: centre aligned
    removeAll(ppr, 'jc');
    if (isLetterhead || kind === 'image' || kind === 'caption') {
      ppr.appendChild(mk(doc, 'jc', { val: 'center' }));
    } else if (isHeading || kind === 'details' || inTable(p)) {
      ppr.appendChild(mk(doc, 'jc', { val: 'left' }));
    } else {
      ppr.appendChild(mk(doc, 'jc', { val: 'both' })); // Body: justified
    }

    // Spacing
    removeAll(ppr, 'spacing');
    const spacingConfig: Record<string, { before: number; after: number; line: number }> = {
      title: { before: 0, after: 20, line: 240 },
      centre: { before: 0, after: 20, line: 240 },
      iic: { before: 0, after: 140, line: 240 },
      dept: { before: 60, after: 60, line: 260 },
      event: { before: 120, after: 180, line: 280 },
      main: { before: 200, after: 80, line: 276 },
      sub: { before: 160, after: 60, line: 276 },
      image: { before: 120, after: 80, line: 240 },
      caption: { before: 40, after: 140, line: 240 },
      details: { before: 0, after: 60, line: 276 },
      body: { before: 0, after: 120, line: 276 },
    };
    const sp = spacingConfig[kind] || { before: 0, after: 120, line: 276 };
    ppr.appendChild(mk(doc, 'spacing', { before: sp.before, after: sp.after, line: sp.line, lineRule: 'auto' }));

    // Rule 4: Keep headings together with the text immediately following them
    if (isHeading) {
      if (!first(ppr, 'keepNext')) ppr.appendChild(mk(doc, 'keepNext'));
    } else {
      removeAll(ppr, 'keepNext'); // Remove keepNext on body and images to prevent unintended page jumps
    }

    // Section 3: Details formatting
    if (kind === 'details') {
      formatDetailsBlock(p, doc);
      continue;
    }

    // Apply run formatting for letterhead, headings, and body
    const runs = all(p, 'r');

    if (kind === 'title') {
      // College Name: 13 pt (sz 26), Bold, Navy #244061, Centre
      runs.forEach((r) => {
        const rpr = first(r, 'rPr') || mk(doc, 'rPr');
        if (!rpr.parentNode) r.insertBefore(rpr, r.firstChild);
        setFonts(rpr, doc);
        setSize(rpr, doc, 26);
        bold(rpr, doc, true);
        colour(rpr, doc, NAVY);
        sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
      });
    } else if (kind === 'centre') {
      // Centre Name: 13 pt (sz 26), Bold, Black, Centre
      runs.forEach((r) => {
        const rpr = first(r, 'rPr') || mk(doc, 'rPr');
        if (!rpr.parentNode) r.insertBefore(rpr, r.firstChild);
        setFonts(rpr, doc);
        setSize(rpr, doc, 26);
        bold(rpr, doc, true);
        colour(rpr, doc, null);
        sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
      });
    } else if (kind === 'iic') {
      // Institution's Innovation Council: 13 pt (sz 26), Bold, Pink #FF0066, Centre
      runs.forEach((r) => {
        const rpr = first(r, 'rPr') || mk(doc, 'rPr');
        if (!rpr.parentNode) r.insertBefore(rpr, r.firstChild);
        setFonts(rpr, doc);
        setSize(rpr, doc, 26);
        bold(rpr, doc, true);
        colour(rpr, doc, PINK);
        sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
      });
    } else if (kind === 'dept') {
      // Department and Programme: 14 pt (sz 28), Bold, Centre
      runs.forEach((r) => {
        const rpr = first(r, 'rPr') || mk(doc, 'rPr');
        if (!rpr.parentNode) r.insertBefore(rpr, r.firstChild);
        setFonts(rpr, doc);
        setSize(rpr, doc, 28);
        bold(rpr, doc, true);
        colour(rpr, doc, null);
        sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
      });
    } else if (kind === 'event') {
      // Event Title: 16 pt (sz 32), Bold, Green #336600, Centre
      runs.forEach((r) => {
        const rpr = first(r, 'rPr') || mk(doc, 'rPr');
        if (!rpr.parentNode) r.insertBefore(rpr, r.firstChild);
        setFonts(rpr, doc);
        setSize(rpr, doc, 32);
        bold(rpr, doc, true);
        colour(rpr, doc, GREEN);
        sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
      });
    } else if (kind === 'main') {
      // Main headings: 16 pt (sz 32), Bold, Left aligned
      runs.forEach((r) => {
        const rpr = first(r, 'rPr') || mk(doc, 'rPr');
        if (!rpr.parentNode) r.insertBefore(rpr, r.firstChild);
        setFonts(rpr, doc);
        setSize(rpr, doc, 32);
        bold(rpr, doc, true);
        colour(rpr, doc, null);
        sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
      });
    } else if (kind === 'sub') {
      // Subheadings: 14 pt (sz 28), Bold, Left aligned
      runs.forEach((r) => {
        const rpr = first(r, 'rPr') || mk(doc, 'rPr');
        if (!rpr.parentNode) r.insertBefore(rpr, r.firstChild);
        setFonts(rpr, doc);
        setSize(rpr, doc, 28);
        bold(rpr, doc, true);
        colour(rpr, doc, null);
        sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
      });
    } else if (kind === 'caption') {
      // Captions: Times New Roman, italic, center
      runs.forEach((r) => {
        const rpr = first(r, 'rPr') || mk(doc, 'rPr');
        if (!rpr.parentNode) r.insertBefore(rpr, r.firstChild);
        setFonts(rpr, doc);
        setSize(rpr, doc, 22); // 11 pt
        if (!first(rpr, 'i')) rpr.appendChild(mk(doc, 'i'));
        sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
      });
    } else {
      // Body text: 12 pt (sz 24), Regular, Justified
      // Rule 1: Convert body paragraphs that are entirely bold into regular text.
      // Preserve intentional bold formatting in headings, labels, and designated elements.
      const textRuns = runs.filter((r) => text(r).trim().length > 0);
      const isEntirelyBold =
        textRuns.length > 0 &&
        textRuns.every((r) => {
          const rp = first(r, 'rPr');
          return rp && first(rp, 'b') && (!rp.getAttributeNS(W, 'val') || rp.getAttributeNS(W, 'val') !== '0');
        });

      runs.forEach((r) => {
        const rpr = first(r, 'rPr') || mk(doc, 'rPr');
        if (!rpr.parentNode) r.insertBefore(rpr, r.firstChild);
        setFonts(rpr, doc);
        setSize(rpr, doc, 24); // 12 pt
        if (!inLink(r)) removeAll(rpr, 'color');

        if (isEntirelyBold && !inTable(p)) {
          // Entire paragraph was bold -> un-bold to regular
          bold(rpr, doc, false);
        }
        // If not entirely bold, existing bold is preserved on individual intentional runs!

        sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
      });
    }

    sortContainerChildren(ppr, PPR_SCHEMA_ORDER);
  }

  // Rule 4: If a heading would otherwise become stranded between two full-page photographs, move it to the next page
  const paras = kids(body, 'p');
  for (let i = 1; i < paras.length - 1; i++) {
    const curText = text(paras[i]);
    const isH = matchAny(MAIN_HEADINGS, curText) || matchAny(SUB_HEADINGS, curText);
    if (isH && hasImg(paras[i - 1]) && hasImg(paras[i + 1])) {
      const ppr = first(paras[i], 'pPr') || mk(doc, 'pPr');
      if (!first(ppr, 'pageBreakBefore')) {
        ppr.appendChild(mk(doc, 'pageBreakBefore'));
        sortContainerChildren(ppr, PPR_SCHEMA_ORDER);
      }
    }
  }

  // Rule 5: TABLES
  // - Apply light shading to table header rows (E7ECF4)
  // - Enable repeating header rows across pages (tblHeader)
  // - Prevent individual table rows from splitting across pages (cantSplit)
  // - Preserve existing table content, structure, dimensions
  all(body, 'tbl').forEach((tbl) => {
    tablesUpdated++;
    const rows = kids(tbl, 'tr');
    if (!rows.length) return;

    // Header row
    const firstRow = rows[0];
    const trPr0 = first(firstRow, 'trPr') || mk(doc, 'trPr');
    if (!trPr0.parentNode) firstRow.insertBefore(trPr0, firstRow.firstChild);
    if (!first(trPr0, 'tblHeader')) trPr0.appendChild(mk(doc, 'tblHeader'));
    if (!first(trPr0, 'cantSplit')) trPr0.appendChild(mk(doc, 'cantSplit'));
    sortContainerChildren(trPr0, TRPR_SCHEMA_ORDER);

    // Light shading and bold on header row cells
    kids(firstRow, 'tc').forEach((tc) => {
      const tcpr = first(tc, 'tcPr') || mk(doc, 'tcPr');
      if (!tcpr.parentNode) tc.insertBefore(tcpr, tc.firstChild);
      removeAll(tcpr, 'shd');
      tcpr.appendChild(mk(doc, 'shd', { val: 'clear', color: 'auto', fill: 'E7ECF4' }));
      sortContainerChildren(tcpr, TCPR_SCHEMA_ORDER);

      all(tc, 'r').forEach((r) => {
        const rpr = first(r, 'rPr') || mk(doc, 'rPr');
        if (!rpr.parentNode) r.insertBefore(rpr, r.firstChild);
        setFonts(rpr, doc);
        setSize(rpr, doc, 24); // 12 pt
        bold(rpr, doc, true);
        sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
      });
    });

    // Content rows: cantSplit and Times New Roman 12 pt
    rows.slice(1).forEach((r) => {
      const trpr = first(r, 'trPr') || mk(doc, 'trPr');
      if (!trpr.parentNode) r.insertBefore(trpr, r.firstChild);
      if (!first(trpr, 'cantSplit')) trpr.appendChild(mk(doc, 'cantSplit'));
      sortContainerChildren(trpr, TRPR_SCHEMA_ORDER);

      all(r, 'r').forEach((run) => {
        const rpr = first(run, 'rPr') || mk(doc, 'rPr');
        if (!rpr.parentNode) run.insertBefore(rpr, run.firstChild);
        setFonts(rpr, doc);
        setSize(rpr, doc, 24); // 12 pt
        sortContainerChildren(rpr, RPR_SCHEMA_ORDER);
      });
    });
  });

  // Rule 5: PHOTOGRAPHS
  // Scale down photographs that exceed available page dimensions, preserving aspect ratio
  const MAX_W_EMU = 6.2 * 914400; // 6.2 inches printable width
  const MAX_H_EMU = 8.0 * 914400; // 8.0 inches printable height
  all(body, 'drawing').forEach((dr) => {
    const ext = dr.getElementsByTagNameNS(WP, 'extent')[0];
    if (!ext) return;
    const cx = +(ext.getAttribute('cx') || 0);
    const cy = +(ext.getAttribute('cy') || 0);
    if (!cx || !cy) return;

    const scaleFactor = Math.min(1, MAX_W_EMU / cx, MAX_H_EMU / cy);
    if (scaleFactor < 1) {
      const ncx = Math.floor(cx * scaleFactor);
      const ncy = Math.floor(cy * scaleFactor);
      ext.setAttribute('cx', String(ncx));
      ext.setAttribute('cy', String(ncy));
      scaled++;

      Array.from(dr.getElementsByTagNameNS(A, 'ext')).forEach((aExt) => {
        if (+(aExt.getAttribute('cx') || 0) === cx) {
          aExt.setAttribute('cx', String(ncx));
          aExt.setAttribute('cy', String(ncy));
        }
      });
    }
  });

  // Rule 4: PAGE MARGINS
  // Left: 0.75 in (1080 twips), Right: 0.75 in (1080 twips), Top: ~0.7 in (1008 twips), Bottom: 0.5 in (720 twips)
  all(body, 'pgMar').forEach((pm) => {
    pm.setAttributeNS(W, 'w:left', '1080');
    pm.setAttributeNS(W, 'w:right', '1080');
    pm.setAttributeNS(W, 'w:top', '1008');
    pm.setAttributeNS(W, 'w:bottom', '720');
    pm.setAttributeNS(W, 'w:header', '567');
    pm.setAttributeNS(W, 'w:footer', '567');
  });

  return { scaled, removed, tablesUpdated, logosPreserved: logoInfo.hasPsg && logoInfo.hasIic, logosAdded };
}

/**
 * Main Formatting Entry Point:
 * Unified IIC Formatting System.
 * Removes Safe vs Standardised dual modes. Executes one deterministic formatting pipeline.
 */
export async function formatDocx(
  file: File | Blob | ArrayBuffer
): Promise<FormatResult> {
  const originalBlob = file instanceof Blob ? file : new Blob([file]);

  try {
    const arrayBuffer = file instanceof ArrayBuffer ? file : await file.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer, NOF);

    const docFile = zip.file('word/document.xml');
    if (!docFile) {
      return {
        blob: originalBlob,
        info: { pageMarginsApplied: false },
      };
    }

    const xmlStr = await docFile.async('string');
    const doc = parse(xmlStr);
    if (doc.getElementsByTagName('parsererror').length > 0) {
      console.warn('Docx parser error, keeping original document');
      return {
        blob: originalBlob,
        info: { pageMarginsApplied: false },
      };
    }

    // 1. Standardize headers, footers, and styles to Times New Roman
    await standardizeStylesAndHeaders(zip);

    // 2. Apply Unified IIC Formatting Rules to document body
    const formatInfo = await applyUnifiedIicFormatting(doc, zip);

    // 3. Serialize back into word/document.xml
    zip.file('word/document.xml', ser(doc), NOF);

    // 4. Extract metrics
    const plainText = (doc.documentElement.textContent || '').replace(/\s+/g, ' ').trim();
    const words = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
    let images = 0;
    for (const p of Object.keys(zip.files)) {
      if (p.startsWith('word/media/')) images++;
    }

    const generatedBlob = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 9 },
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    return {
      blob: generatedBlob,
      info: {
        pageMarginsApplied: true,
        ...formatInfo,
      },
      text: plainText,
      words,
      images,
    };
  } catch (err) {
    console.warn('formatDocx encountered error, returning untouched original file:', err);
    return {
      blob: originalBlob,
      info: { pageMarginsApplied: false },
    };
  }
}
