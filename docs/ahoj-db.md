# AHoJ-DB Integration

Beyond predicting cryptic binding sites on a single structure, CryptoShow can place that
structure in the context of the protein's other known conformations. It does this through searching
a database of precomputed apo (ligand-free) and holo (ligand-bound) forms of protein structures named [AHoJ-DB](https://apoholo.cz/).

## How CryptoShow integrates AHoJ-DB

1. For the queried protein, CryptoShow looks up related conformations in AHoJ-DB. The AHoJ-DB query is composed using the inputed PDB/UniProt ID.
2. The returned apo/holo structures can be viewed in the 3D viewer, superposed to the original structure. 
3. CryptoShow generates a **simple interpolated trajectory** between conformations.

This step requires a structure known to AHoJ-DB (a PDB or AlphaFold entry); custom uploaded structures only get the prediction.

> **The interpolated trajectory is illustrative only.** It is a geometric interpolation between
> two experimental conformations, **not** a molecular-dynamics simulation. It should not be taken
> as biological evidence of the actual pathway; a proper molecular simulation is required to
> describe the real mechanism of the conformational change.

## Further reading

- AHoJ / AHoJ-DB: <https://apoholo.cz/>
- AHoJ publication: Feidakis et al., *AHoJ: rapid, tailored search and retrieval of apo and holo protein structures for user-defined ligands*, Bioinformatics, 2022, <https://doi.org/10.1093/bioinformatics/btac701>
- AHoJ-DB publication: Feidakis et al., *AHoJ-DB: A PDB-wide Assignment of apo & holo Relationships Based on Individual Protein–Ligand Interactions*, Journal of Molecular Biology, 2024, <https://doi.org/10.1016/j.jmb.2024.168545>

<!-- TODO(docs): expand with the concrete integration details — which AHoJ-DB endpoints are
     called, how conformers are selected and filtered, how the trajectory is computed, and any
     configuration/limits. -->
