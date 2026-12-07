import { AHoJStructure } from "../types";
import { getApiUrl } from "../utils";

export type AHoJPocketResidueRow = {
    chain: string;
    queryLigand: string;
    residues: string;
};

const residueDigits = (value: string) => value.replace(/\D/g, "");

const pairChainsAndResidues = (chains: string[], residues: string[]) => {
    const seqs = residues.map(residueDigits).filter(Boolean);
    const chainIds = chains.filter(chain => chain.trim() !== "");
    if (seqs.length === 0 || chainIds.length === 0) return [];
    const ids: string[] = [];
    for (const chain of chainIds) {
        for (const seq of seqs) ids.push(`${chain}_${seq}`);
    }
    return ids;
};

export const attrResidueIds = (raw: unknown, chains: string[]) => {
    if (typeof raw !== "string") return [];
    const ids: string[] = [];
    const bare: string[] = [];
    for (const token of raw.split(/\s+/)) {
        if (!token) continue;
        const parts = token.split("_");
        if (parts.length >= 3 && parts[0]) {
            const seq = residueDigits(parts[parts.length - 1]);
            if (seq) ids.push(`${parts[0]}_${seq}`);
            continue;
        }
        if (parts.length === 2 && parts[0] && /\d/.test(parts[1])) {
            const seq = residueDigits(parts[1]);
            if (seq) ids.push(`${parts[0]}_${seq}`);
            continue;
        }
        const seq = residueDigits(token);
        if (seq) bare.push(seq);
    }
    ids.push(...pairChainsAndResidues(chains, bare));
    return ids;
};

export const pairMappedResidues = pairChainsAndResidues;

const pocketKey = (pocket: string) => {
    const match = /^p(\d+)$/.exec(pocket);
    return match ? `pocket_${match[1]}` : pocket;
};

const pocketLabel = (structure: AHoJStructure) => {
    if (typeof structure.pocket === "string") return structure.pocket;
    const fromAttrs = structure.attrs?.pocket;
    return typeof fromAttrs === "string" ? fromAttrs : "";
};

const isAlphaFold = (structure: AHoJStructure) => {
    return structure.is_alphafold === true || structure.pdb_id.toUpperCase().startsWith("AF");
};

export const residuesForStructure = (structure: AHoJStructure, rows: AHoJPocketResidueRow[]) => {
    if (isAlphaFold(structure)) {
        const poi = structure.target_poi
            ?? (typeof structure.attrs?.query_POI === "string" ? structure.attrs.query_POI : "");
        const target = (structure.target_pdb_id ?? "").toLowerCase();
        const row = rows.find(entry =>
            entry.chain.toUpperCase().startsWith("AF_")
            && entry.queryLigand === poi
            && structure.chains.some(chain => entry.chain.toLowerCase().endsWith(target + chain.toLowerCase()))
        );
        return row ? attrResidueIds(row.residues, structure.chains) : [];
    }

    const key = pocketKey(pocketLabel(structure));
    const row = rows.find(entry =>
        entry.chain.toLowerCase() === structure.pdb_id.toLowerCase() && entry.queryLigand === key
    );
    return row ? attrResidueIds(row.residues, structure.chains) : [];
};

const parsePocketResiduesCsv = (text: string): AHoJPocketResidueRow[] => {
    const lines = text.split(/\r?\n/).filter(line => line.trim() !== "");
    if (lines.length === 0) return [];
    const header = lines[0].split(",").map(cell => cell.trim());
    const chainIndex = header.indexOf("chain");
    const ligandIndex = header.indexOf("query_ligand");
    const residueIndex = header.indexOf("mapped_binding_residues");
    if (chainIndex < 0 || ligandIndex < 0 || residueIndex < 0) return [];
    return lines.slice(1).map(line => {
        const cells = line.split(",");
        return {
            chain: (cells[chainIndex] ?? "").trim(),
            queryLigand: (cells[ligandIndex] ?? "").trim(),
            residues: (cells[residueIndex] ?? "").trim(),
        };
    }).filter(row => row.chain !== "");
};

const readZipEntry = async (bytes: Uint8Array, fileName: string): Promise<Uint8Array | null> => {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    const earliest = Math.max(0, bytes.length - 22 - 0xffff);
    for (let offset = bytes.length - 22; offset >= earliest; offset--) {
        if (view.getUint32(offset, true) === 0x06054b50) {
            eocd = offset;
            break;
        }
    }
    if (eocd < 0) return null;

    let cursor = view.getUint32(eocd + 16, true);
    const count = view.getUint16(eocd + 10, true);
    for (let index = 0; index < count; index++) {
        if (view.getUint32(cursor, true) !== 0x02014b50) return null;
        const method = view.getUint16(cursor + 10, true);
        const compressedSize = view.getUint32(cursor + 20, true);
        const nameLength = view.getUint16(cursor + 28, true);
        const extraLength = view.getUint16(cursor + 30, true);
        const commentLength = view.getUint16(cursor + 32, true);
        const localOffset = view.getUint32(cursor + 42, true);
        const name = new TextDecoder().decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
        cursor += 46 + nameLength + extraLength + commentLength;
        if (name !== fileName && !name.endsWith(`/${fileName}`)) continue;

        const localNameLength = view.getUint16(localOffset + 26, true);
        const localExtraLength = view.getUint16(localOffset + 28, true);
        const dataStart = localOffset + 30 + localNameLength + localExtraLength;
        const compressed = bytes.subarray(dataStart, dataStart + compressedSize);
        if (method === 0) return compressed;
        if (method === 8) {
            const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
            return new Uint8Array(await new Response(stream).arrayBuffer());
        }
        return null;
    }
    return null;
};

export const pocketRowsFromZip = async (buffer: ArrayBuffer) => {
    const entry = await readZipEntry(new Uint8Array(buffer), "pocket_residues.csv");
    if (!entry) return [];
    return parsePocketResiduesCsv(new TextDecoder().decode(entry));
};

export const fetchPocketResidueRows = async (fileHash: string, resultZipUrl: string) => {
    const remotePath = resultZipUrl.replace(/^\//, "");
    const proxied = await fetch(getApiUrl(`/proxy/ahoj/${fileHash}/${remotePath}`));
    if (!proxied.ok) throw new Error(`Failed to fetch AHoJ result archive: ${proxied.status}`);
    const downloaded: { file_name?: string; } = await proxied.json();
    const fileName = downloaded.file_name || remotePath.split("/").pop();
    if (!fileName) return [];
    const file = await fetch(getApiUrl(`/file/${fileHash}/${fileName}`));
    if (!file.ok) throw new Error(`Failed to read AHoJ result archive: ${file.status}`);
    return pocketRowsFromZip(await file.arrayBuffer());
};
