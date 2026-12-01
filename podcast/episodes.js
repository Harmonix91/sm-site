/*
  Solving Infrastructure: episode list.
  Used by the podcast page (/podcast/) and the panel on the home page.

  TO ADD A NEW EPISODE: copy one block, paste it at the TOP of the list,
  and change the details. The YouTube id is the part after "v=" in the
  video link, e.g. youtube.com/watch?v=2djllRrPyvM  ->  "2djllRrPyvM".

  season: 1, 2 ... for Solving Infrastructure episodes.
  season: 0 for earlier conversations (before the show was relaunched).
  role is optional.
*/
window.SI_EPISODES = [
  {
    id: "2djllRrPyvM",
    season: 1, episode: 2,
    guest: "David Wildash",
    title: "From Writing the Grid Rules to Playing by Them",
    length: "43:27"
  },
  {
    id: "8W6evmEgfho",
    season: 1, episode: 1,
    guest: "Simon Reilly",
    title: "He Raised $200M and Wishes He’d Asked for More",
    length: "50:44"
  },

  /* ---- Earlier conversations ---- */
  {
    id: "PvIKwyA5LPg", season: 0,
    guest: "Emma Tinker",
    role: "CIO & Co-Founder, Asper Investment Management",
    title: "Greenfield, Grit, and Growth Equity",
    length: "51:41"
  },
  {
    id: "8m8wvT9m6qE", season: 0,
    guest: "Chris Elder",
    role: "CEO, Fidra Energy",
    title: "Building the UK’s Largest BESS Project: Thorpe Marsh",
    length: "45:21"
  },
  {
    id: "HkhyNSuEitU", season: 0,
    guest: "Ed Pateman-Jones",
    role: "CEO, SONAURA Energy",
    title: "Off-site Private Wire Solutions",
    length: "59:01"
  },
  {
    id: "G72QvLbnjXk", season: 0,
    guest: "Dan Wells",
    role: "Partner, Foresight Group",
    title: "Purpose-Driven Investment",
    length: "1:00:46"
  },
  {
    id: "n4g6f7sUkyc", season: 0,
    guest: "Richard Burrell",
    role: "Executive Chairman, Bring Energy",
    title: "Risk, Reward and Renewables",
    length: "52:12"
  },
  {
    id: "weo56ChPRLU", season: 0,
    guest: "Giles Hanglin",
    role: "CEO, Apatura",
    title: "BESS, Data Centres and a 10GW Pipeline",
    length: "41:47"
  },
  {
    id: "pNJ-zYKtuE0", season: 0,
    guest: "Mike Cooke",
    role: "MD, Vital Energi",
    title: "Untapping Potential to Reach Net Zero",
    length: "50:02"
  }
];

window.SI_LINKS = {
  youtube: "https://www.youtube.com/@sonderandmetric",
  /* Add these when the show is live on them. Empty ones stay hidden. */
  spotify: "",
  apple: ""
};
