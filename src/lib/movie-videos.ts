export interface SuggestedVideo {
  id: string;
  title: string;
  film: string;
}

/**
 * Classic Hindi film songs picked for the result-time video screen. The admin
 * panel can replace them with one fixed YouTube URL. YouTube search needs an
 * API key, so this local list is the suggested rotation.
 */
export const SUGGESTED_VIDEOS: SuggestedVideo[] = [
  { id: "KqpIIaCJggY", title: "Ankhiyon Ke Jharokhon Se", film: "Ankhiyon Ke Jharokhon Se" },
  { id: "Ewj3fShfZow", title: "Kehna Hai", film: "Padosan" },
  { id: "szFxM9KBNMA", title: "Main Chali Main Chali", film: "Padosan" },
  { id: "5KkkDRCj3l8", title: "Hansta Hua Noorani Chehra", film: "Parasmani" },
  { id: "MJK27x0MBGs", title: "Babuji Dheere Chalna", film: "Aar Paar" },
  { id: "gvL3q9o7s0E", title: "Leke Pehla Pehla Pyar", film: "CID" },
  { id: "FzVG01dDTCA", title: "Jab Pyar Kiya To Darna Kya", film: "Mughal-e-Azam" },
  { id: "CX8fatp6Axc", title: "Old Hindi Songs Jukebox", film: "Evergreen hits" },
];

export function getSuggestedVideo(index: number): SuggestedVideo {
  const video = SUGGESTED_VIDEOS[Math.abs(index) % SUGGESTED_VIDEOS.length];
  return video ?? { id: "i2SDfOtmNK8", title: "Old Hindi Songs", film: "Evergreen hits" };
}

export function getSuggestedVideoUrl(index: number) {
  const video = getSuggestedVideo(index);
  return `https://www.youtube.com/watch?v=${video.id}`;
}
