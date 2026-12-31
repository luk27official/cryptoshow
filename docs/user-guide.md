# User guide

A short walkthrough of the main features of [CryptoShow](https://cryptoshow.cz).

## 1. Submit a protein

On the home page, either:

- enter a **PDB or AlphaFold/UniProt ID** (e.g. `1CB6`), or
- **upload a structure file** (`.pdb`, `.cif`, `.pdb1`).

![The CryptoShow input form on the home page](img/01-input.png)
*The input form: enter a PDB/AlphaFold ID or upload a structure file, then submit.*

CryptoShow predicts the cryptic binding residues and clusters them into pockets. For most proteins
this takes seconds to tens of seconds; large multi-chain proteins take a few minutes.

## 2. Explore the prediction

The result opens in a 3D viewer ([Mol*](https://molstar.org/)) with the predicted pockets
highlighted. For each pocket, it is possible to:

- inspect its residues and per-residue scores,
- copy the residue IDs or a ready-made **PyMOL selection command**,
- focus the view on the pocket.

![A predicted pocket highlighted in the 3D viewer, with its residue list and scores](img/02-prediction.png)
*A predicted pocket highlighted in the viewer, with its residues, scores, and the PyMOL command.*

## 3. Find other conformations (AHoJ)

> **Note:** this step needs a PDB/UniProt protein so AHoJ can identify it. It is not available for
> custom uploaded structures.

On a pocket, clicking **"Obtain conformational ensemble"** starts an AHoJ query.

The query goes to [AHoJ-DB](https://apoholo.cz/), a database that collects other experimentally
solved structures of the same protein from the PDB and splits them into **apo** (ligand-free) and
**holo** (ligand-bound) states, already superposed onto the query structure.

A site is cryptic because it is absent or hidden in the apo state and only forms in the holo state.
Seeing the apo and holo structures side by side reveals that difference, and can help explaining why
CryptoShow labelled the pocket as cryptic.

> ⏳ **The AHoJ query can take several minutes to finish**, as it searches and superposes structures.

Once it finishes, the returned conformations are listed and loaded into the viewer, superposed on
the query structure for comparison of the open and closed states.

![AHoJ results: apo and holo conformations listed and superposed in the viewer](img/03-ahoj-results.png)
*The **Obtain conformational ensemble** button (in the pocket panel) starts the query; the returned apo/holo conformations then appear in the table and superposed in the viewer.*

## 4. The pocket-opening trajectory

For a retrieved conformation, CryptoShow can interpolate a short **trajectory** between the two
states, animating the pocket opening. Clicking the visibility (eye) icon shows the structure, and a
play button then appears next to it that starts the animation.

![The pocket-opening trajectory animating in the viewer](img/04-trajectory.gif)
*Click the visibility (eye) icon to show the structure; a play button then appears next to it, which starts the animation.*

> The trajectory is a geometric interpolation between two experimental structures, it is not a
> molecular-dynamics simulation. It only serves as an illustration the conformational change.
