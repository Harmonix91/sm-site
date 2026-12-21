/*
  Solving Infrastructure: episode list.
  Used by the podcast page (/podcast/) and the panel on the home page.

  TO ADD A NEW EPISODE: copy one block, paste it at the TOP of the list,
  and change the details. The YouTube id is the part after "v=" in the
  video link, e.g. youtube.com/watch?v=2djllRrPyvM  ->  "2djllRrPyvM".

  season: 1, 2 ... for Solving Infrastructure episodes.
  role (e.g. "CEO, Fidra Energy") is optional.

  AFTER EDITING: bump the ?v= number where this file is loaded
  (podcast/index.html and index.html) so browsers fetch the new list.
*/
window.SI_EPISODES = [
  {
    id: "dHQHBl88Zn4",
    season: 1, episode: 3,
    guest: "Chris Tanner",
    role: "Partner, Foresight Group",
    title: "Protecting and Creating Value in Infrastructure",
    length: "36:51"
  },
  {
    id: "2djllRrPyvM",
    season: 1, episode: 2,
    guest: "David Wildash",
    role: "Chief Strategy Officer, Apatura",
    title: "From Writing the Grid Rules to Playing by Them",
    length: "43:27"
  },
  {
    id: "8W6evmEgfho",
    season: 1, episode: 1,
    guest: "Simon Reilly",
    role: "CEO & Co-Founder, Aurora Utilities",
    title: "He Raised $200M and Wishes He’d Asked for More",
    length: "50:44"
  }
];

window.SI_LINKS = {
  youtube: "https://www.youtube.com/@sonderandmetric",
  spotify: "https://open.spotify.com/show/5tyGDSGXTRaoj4IEuFEXCg",
  apple: "https://podcasts.apple.com/us/podcast/solving-infrastructure/id6833699023"
};
