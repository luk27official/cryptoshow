# AHoJ Integration

Beyond predicting cryptic binding sites on a single structure, CryptoShow can place that
structure in the context of the protein's other known conformations. It does this through
[AHoJ](https://apoholo.cz/), a service that searches the PDB for other structures of the same
protein and sorts them into apo (ligand-free) and holo (ligand-bound) forms relative to the query.

## How CryptoShow integrates AHoJ

The integration runs per predicted pocket in three stages, i.e. each predicted pocket requires a separate AHoJ query. 

### 1. Building the query

For a predicted pocket, CryptoShow computes the geometric center of its residues, picks the
residue nearest that center, and builds an AHoJ query of the form `<structure> <chain> <residue>
<number>` (for example `4zbf A GLY 142`). The query is wrapped into an AHoJ job configuration
(`{ "job_name": ..., "queries": ..., "options": {} }`).

Because the query uses the structure's identifier, this works only for a PDB or UniProt/AlphaFold
input AHoJ can resolve; a custom uploaded structure has no such identifier and skips this step (however it
still gets the prediction of cryptic binding sites).

### 2. Running the AHoJ job

The job is submitted through the CryptoShow backend, which proxies to the AHoJ service at
`https://next.apoholo.cz`:

- `POST /proxy/ahoj/job` → `https://next.apoholo.cz/api/ahoj/job` — submit the job, returns a `job_id`
- `GET /proxy/ahoj/{task_hash}/api/ahoj/job/{job_id}/status` — queried every 5 s until `done`
- `GET /proxy/ahoj/{task_hash}/api/ahoj/job/{job_id}` — the result: the matching apo/holo structures

The proxy keeps the browser from calling apoholo.cz directly (avoiding CORS) and lets responses be
stored under the task. AHoJ returns the related structures already **superposed** onto the query
structure; CryptoShow downloads those aligned structures through the same proxy and loads them into
the Mol* viewer.

### 3. Building the trajectory

The interpolated motion is computed by CryptoShow. For an aligned
structure, the backend (`GET /animate/{task_hash}/{aligned_structure}/{chains}`) does the following:

1. matches residues between the original and the aligned structure by their longest common substring,
2. interpolates the atomic positions of the matched residues between the two conformations with a
   cubic spline, and
3. writes a PDB structure file plus an XTC trajectory, with progress streamed to the viewer over a WebSocket (`/ws/task-status/{task_id}`).

> **The interpolated trajectory is illustrative only.** It is a geometric interpolation between
> two experimental conformations. It is **not** a molecular-dynamics simulation. It should not be taken
> as biological evidence of the actual pathway; a proper molecular simulation is required to
> describe the biological mechanism of the conformational change.

## Further reading

- AHoJ / AHoJ-DB: <https://apoholo.cz/>
- AHoJ publication: Feidakis et al., *AHoJ: rapid, tailored search and retrieval of apo and holo protein structures for user-defined ligands*, Bioinformatics, 2022, <https://doi.org/10.1093/bioinformatics/btac701>
- AHoJ-DB publication: Feidakis et al., *AHoJ-DB: A PDB-wide Assignment of apo & holo Relationships Based on Individual Protein–Ligand Interactions*, Journal of Molecular Biology, 2024, <https://doi.org/10.1016/j.jmb.2024.168545>

