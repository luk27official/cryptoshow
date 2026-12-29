import packageJson from "../../package.json";
import { useTheme } from "../hooks/useTheme";
import "./AboutPage.css";

// TODO(about): replace placeholder emails with real ones.
const authors = [
    { name: "David Hoksza", role: "Project lead", email: "david.hoksza (at) matfyz.cuni.cz", photo: "/david-hoksza.png" },
    { name: "Lukáš Polák", role: "Software developer", email: "admin (at) lukaspolak.cz", photo: "/lukas-polak.jpg" },
    { name: "Boris Kapustík", role: "Software developer", email: "boriskokap (at) gmail.com", photo: "/boris-kapustik.jpg" },
    { name: "Vít Škrhák", role: "Model developer", email: "vit.skrhak (at) matfyz.cuni.cz", photo: "/vit-skrhak.jpg" },
    { name: "Marian Novotný", role: "Scientific advisor", email: "marian.novotny (at) natur.cuni.cz", photo: "/marian-novotny.jpg" },
];

function AboutPage() {
    const { theme } = useTheme();
    const isDarkMode = theme === "dark";

    return (
        <div className="about-container">
            <h2>About CryptoShow (v{packageJson.version})</h2>

            {/* TODO(about): review/replace the drafted Overview text below. */}
            <h3>Overview</h3>
            <p>
                Proteins are the building blocks of living organisms, and they carry out their functions by
                interacting with other molecules. Many of these interactions involve small molecules, the same
                class of molecules that make up the majority of today's drugs. These molecules bind at specific
                locations known as binding sites, often called targets in drug discovery.
            </p>
            <p>
                Some binding sites are not visible in a protein's unbound conformation and only show up when the protein
                reshapes upon ligand binding or through its own dynamics. These hidden binding sites (often called <i>cryptic</i>) can turn proteins once
                considered &ldquo;undruggable&rdquo; into drug targets. A clinically relevant example is KRAS G12C, a cancer
                driver whose <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC4274051/" target="_blank" rel="noopener noreferrer">cryptic pocket</a> led
                to the approval of the drug sotorasib.
            </p>
            <p>
                CryptoShow is a web application for predicting and visualizing cryptic binding sites in protein
                structures. On top of that, if other conformations of the queried protein exist in the PDB, CryptoShow can search for those,
                visualize them and show a simple trajectory via interpolation. The trajectory however shouldn't be
                taken as biological evidence, and further molecular simulation should be run for an exact biological mechanism
                of the conformational change.
            </p>

            <figure className="overview-figure">
                <img src="/mcl-1.gif" alt="Animation of the cryptic binding site opening in MCL-1" className="overview-gif" />
                <figcaption>
                    Another interesting example is the MCL-1 protein (PDB 4ZBF, ligand 4M7), a cancer drug target. Its binding site <a href="https://pubmed.ncbi.nlm.nih.gov/23244564/" target="_blank" rel="noopener noreferrer">opens when two helices shift</a>,
                    so standard tools like P2Rank don't find the binding site in the ligand-free state. However, the CryptoShow tool is able to identify it, even in the ligand-free state. The original closed state is shown
                    in transparent green for comparison. The ligand was removed for better clarity. The visualization was created by CryptoShow.
                </figcaption>
            </figure>

            <h3>Method &amp; Dataset</h3>
            <p>
                CryptoShow runs on top of a <a href="https://dl.acm.org/doi/abs/10.1145/3765612.3767221" target="_blank" rel="noopener noreferrer">finetuned ESM2 protein language model</a>. Briefly, the model finetuning was done in two phases:
                first, the model was shown a dataset of general binding sites called <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11552181/" target="_blank" rel="noopener noreferrer">LIGYSIS</a> to get a notion what a general binding site is.
                In the second phase, the finetuning was finished on a specialized training dataset of cryptic binding sites called <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11725321/" target="_blank" rel="noopener noreferrer">CryptoBench</a>.
                After the prediction of cryptic binding residues, the residues are clustered into pockets. The computation takes a few minutes, 
                depending on the size of the protein and the number of residues.
            </p>
            <p>
                For more details, check out the <a href="https://github.com/luk27official/cryptoshow" target="_blank" rel="noopener noreferrer">GitHub repository</a>.
            </p>
            <h3>Contact</h3>
            <p>
                If you find anything interesting, be it an exciting binding site or a <a href="https://github.com/cusbg/cryptoshow/issues" target="_blank" rel="noopener noreferrer">bug in the software</a>, or you are just a cryptic binding site enthusiast and would like to chat,
                feel free to contact us!
            </p>
            <div className="author-grid">
                {authors.map((author) => (
                    <div className="author-card" key={author.name}>
                        <img className="author-photo" src={author.photo} alt={author.name} />
                        <div className="author-name">{author.name}</div>
                        <div className="author-role">{author.role}</div>
                        <div className="author-email">{author.email}</div>
                    </div>
                ))}
            </div>
            <p>
                Developed at the <a href="https://bioinformatics.cuni.cz/cusbg/" target="_blank" rel="noopener noreferrer">Charles University Structural Bioinformatics Group</a>.
            </p>
            <p>
                Check out our other bioinformatics tools and resources:{" "}
                <a href="https://github.com/rdk/p2rank" target="_blank" rel="noopener noreferrer">P2Rank</a>,{" "}
                <a href="https://prankweb.cz/" target="_blank" rel="noopener noreferrer">PrankWeb</a>,{" "}
                <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11725321/" target="_blank" rel="noopener noreferrer">CryptoBench</a>, and others.
            </p>
            <h3>Support</h3>
            <p>
                Part of this work was carried out with the support of <a href="https://www.elixir-czech.cz/services" target="_blank" rel="noopener noreferrer">ELIXIR CZ</a> Research Infrastructure (ID LM2023055, MEYS CR).
            </p>
            <div className="logo-container">
                <a href="https://www.elixir-czech.cz/services" target="_blank" rel="noopener noreferrer">
                    <img src={isDarkMode ? "/elixir-czech-dark.svg" : "/elixir-czech.svg"} alt="ELIXIR CZ Logo" className="elixir-logo" width="120rem" height="96rem" />
                </a>
            </div>
        </div>
    );
}

export default AboutPage;
