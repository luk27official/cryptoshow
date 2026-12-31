# CryptoShow

[![web](https://img.shields.io/badge/web-cryptoshow.cz-blue.svg)](https://cryptoshow.cz)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![model paper](https://img.shields.io/badge/model-paper-blue.svg)](https://doi.org/10.1145/3765612.3767221)

CryptoShow is a web application for predicting and visualizing **cryptic binding sites** in protein structures. Cryptic sites stay hidden in a protein's unbound conformation and only appear when the protein reshapes upon ligand binding or through its own dynamics, so general binding-site predictors such as [PrankWeb](https://prankweb.cz/) / [P2Rank](https://github.com/rdk/p2rank), might miss those sites.

CryptoShow runs on top of a [finetuned ESM-2 protein language model](https://doi.org/10.1145/3765612.3767221) trained on the [CryptoBench](https://doi.org/10.1093/bioinformatics/btae745) dataset to predict cryptic binding residues. If other conformations of the queried protein exist in the PDB, CryptoShow fetches them through [AHoJ-DB](https://apoholo.cz/) and shows a simple interpolated trajectory between them (see the [AHoJ-DB integration docs](docs/ahoj-db.md)).

<p align="center">
  <img src="frontend/public/mcl-1.gif" alt="Cryptic binding site opening in MCL-1" />
</p>

> The cryptic binding site of MCL-1 (PDB [4ZBF](https://www.rcsb.org/structure/4ZBF), ligand 4M7), a cancer drug target, [opens when two helices shift](https://pubmed.ncbi.nlm.nih.gov/23244564/), so standard tools like P2Rank do not find it in the ligand-free state, whereas CryptoShow identifies it. The original closed state is shown in transparent green for comparison; the ligand was removed for clarity.

## Features

- Residue-level prediction of cryptic binding sites
- Interactive 3D visualization in the browser ([Mol*](https://molstar.org/))
- Retrieval of alternative apo/holo conformations from [AHoJ-DB](docs/ahoj-db.md)
- Interpolated trajectory between conformations

## Tech stack

- **Frontend:** React + TypeScript + Vite, [Mol*](https://molstar.org/) viewer
- **Backend:** FastAPI + Celery (CPU/GPU workers), Redis
- **Model:** finetuned ESM-2 model
- **Infrastructure:** Docker Compose, Flower, Prometheus + Grafana

## Quick start

```sh
docker compose --profile <cpu/gpu> up --build
```

The frontend is then available at `localhost:80`. For full build, run, deployment, SSL, monitoring, and maintenance instructions, see **[docs/installation.md](docs/installation.md)**.

## Documentation

- [User guide](docs/user-guide.md)
- [Installation & deployment](docs/installation.md)
- [AHoJ-DB integration](docs/ahoj-db.md)
- [API reference (Swagger)](https://cryptoshow.cz/api/docs)
- Local frontend development: [`frontend/README.md`](frontend/README.md)
- Local backend development: [`backend/README.md`](backend/README.md)

## External resources

- **AHoJ** - apo–holo structure search ([paper](https://doi.org/10.1093/bioinformatics/btac701), [web](https://apoholo.cz/))
- **AHoJ-DB** - database of apo–holo conformations ([paper](https://doi.org/10.1016/j.jmb.2024.168545), [web](https://apoholo.cz/))
- **CryptoBench** - cryptic binding site dataset the model was trained on ([paper](https://doi.org/10.1093/bioinformatics/btae745))
- **Model training** - finetuning the ESM-2 model for cryptic site prediction ([paper](https://doi.org/10.1145/3765612.3767221))
- **seq2pocket** - the prediction pipeline ([paper](https://doi.org/10.1093/bioinformatics/btag778))

## Contact us

Have questions or suggestions? Feel free to [open an issue](https://github.com/cusbg/cryptoshow/issues)!

## License

Licensed under the [MIT license](LICENSE).
