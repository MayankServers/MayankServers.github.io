// Verified anime list — every title below was explicitly listed in the
// "Personal Interests" section of the original mayank.is-a.dev website.
// Do not add titles that aren't confirmed by the site owner.
// Genres are factual metadata used for filtering; posters and synopses are
// fetched at runtime from the public MyAnimeList API (Jikan) and cached.

export const anime = [
  { title: 'Naruto', genres: ['Action', 'Adventure', 'Shounen'] },
  { title: 'Naruto Shippuden', genres: ['Action', 'Adventure', 'Shounen'] },
  { title: 'Boruto', genres: ['Action', 'Adventure', 'Shounen'] },
  { title: 'Demon Slayer', genres: ['Action', 'Supernatural'] },
  { title: 'Jujutsu Kaisen', genres: ['Action', 'Supernatural'] },
  { title: 'Solo Leveling', genres: ['Action', 'Fantasy'] },
  { title: 'Dandadan', genres: ['Action', 'Comedy', 'Supernatural'] },
  { title: "Hell's Paradise", genres: ['Action', 'Adventure'] },
  { title: 'The Eminence in Shadow', genres: ['Isekai', 'Comedy', 'Action'] },
  { title: "Wise Man's Grandchild", genres: ['Isekai', 'Fantasy'] },
  { title: "Aristocrat's Otherworldly Adventure", genres: ['Isekai', 'Fantasy'] },
  { title: 'Mushoku Tensei', genres: ['Isekai', 'Drama', 'Fantasy'] },
  { title: 'My Instant Death Ability is So Overpowered', genres: ['Isekai', 'Action'] },
  { title: 'The Misfit of Demon King Academy', genres: ['Fantasy', 'Action'] },
  { title: 'My Dress-Up Darling', genres: ['Romance', 'Comedy', 'Slice of Life'] },
  { title: 'Rent-a-Girlfriend', genres: ['Romance', 'Comedy'] },
  { title: 'Please Put Them On, Takamine-san', genres: ['Romance', 'Comedy'] },
  { title: 'Alya Sometimes Hides Her Feelings in Russian', genres: ['Romance', 'Comedy'] },
  { title: 'Sword Art Online', genres: ['Action', 'Adventure', 'Sci-Fi'] },
  { title: 'High School DxD', genres: ['Action', 'Supernatural'] },
  { title: 'Gachiakuta', genres: ['Action', 'Fantasy'] },
  { title: 'That Time I Got Reincarnated as a Slime', genres: ['Isekai', 'Fantasy', 'Action'] },
  { title: 'Horimiya', genres: ['Romance', 'Slice of Life'] },
  { title: 'Overlord', genres: ['Isekai', 'Action', 'Fantasy'] },
  { title: 'Rascal Does Not Dream of Bunny Girl Senpai', genres: ['Supernatural', 'Drama', 'Romance'] },
  { title: 'May I Ask For One Final Thing', genres: ['Fantasy', 'Romance'] },
  { title: 'New Saga', genres: ['Fantasy', 'Adventure'] },
  { title: 'Tsukimichi: Moonlit Fantasy', genres: ['Isekai', 'Action', 'Fantasy'] },
  { title: 'The Reincarnation of the Strongest Exorcist in Another World', genres: ['Isekai', 'Fantasy'] },
  { title: 'KonoSuba', genres: ['Isekai', 'Comedy'] },
  {
    title: 'The 100 Girlfriends Who Really, Really, Really, Really, Really Love You',
    genres: ['Comedy', 'Romance'],
  },
  { title: 'Lord of Mysteries', genres: ['Mystery', 'Fantasy'] },
  { title: 'Gate', genres: ['Action', 'Fantasy'] },
  { title: 'No Game No Life', genres: ['Fantasy', 'Adventure'] },
  { title: "Can a Boy and Girl Friendship Hold Up? (No, It Can't!!)", genres: ['Romance', 'Comedy'] },
  { title: 'Chainsaw Man', genres: ['Action', 'Supernatural'] },
  { title: 'Farming Life in Another World', genres: ['Isekai', 'Slice of Life'] },
  { title: 'Oshi no Ko', genres: ['Drama', 'Supernatural'] },
].map((a) => ({ ...a, status: 'Watched' }))

export const animeGenres = [...new Set(anime.flatMap((a) => a.genres))].sort()
