/*
  Solving Infrastructure: episode list.
  Used by the podcast page (/podcast/) and the panel on the home page.

  TO ADD A NEW EPISODE: copy one block, paste it at the TOP of the list,
  and change the details. The YouTube id is the part after "v=" in the
  video link, e.g. youtube.com/watch?v=2djllRrPyvM  ->  "2djllRrPyvM".

  season: 1, 2 ... for Solving Infrastructure episodes.
  role (e.g. "CEO, Fidra Energy") is optional.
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
  }
];

window.SI_LINKS = {
  youtube: "https://www.youtube.com/@sonderandmetric",
  /* Add these when the show is live on them. Empty ones stay hidden. */
  spotify: "",
  apple: ""
};
