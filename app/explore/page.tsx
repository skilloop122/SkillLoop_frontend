"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Search, Star, ChevronDown, Loader2, PauseCircle } from "lucide-react";
import { BottomNav } from "../../components/BottomNav";
import { SideNav } from "../../components/SideNav";
import { useRouter } from "next/navigation";
import { useProfileStore, type UserProfile } from "../../lib/profileStore";
import { useAuthStore } from "../../lib/authStore";
import { useUserFeedbackStore } from "../../lib/userFeedbackStore";

export default function ExplorePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSkillId, setSelectedSkillId] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [requestingSessionId, setRequestingSessionId] = useState<string | null>(null);
  const router = useRouter();

  const { matches, matchesLoading, error, fetchMatches, profile, fetchProfile } = useProfileStore();
  const { hydrated, token } = useAuthStore();
  const { byUser, fetchFeedbackForUser } = useUserFeedbackStore();

  // `profile` is deliberately absent from the deps. It used to be listed, which
  // made this effect re-run the moment fetchProfile resolved and issued a second
  // duplicate /users/matches request on every cold load.
  useEffect(() => {
    if (!hydrated || !token) return;
    if (!profile) void fetchProfile();
    void fetchMatches("20", selectedSkillId);
  }, [hydrated, token, selectedSkillId, fetchMatches, fetchProfile, profile]);

  // Ratings are supplementary, so they are fetched per card in the background
  // and never gate the grid.
  useEffect(() => {
    if (!hydrated || !token) return;
    const ids = new Set<string>();
    matches.forEach((m) => {
      const id = m.user?.id || m.id;
      if (id) ids.add(id);
    });
    ids.forEach((id) => {
      if (!byUser[id]) void fetchFeedbackForUser(id);
    });
  }, [hydrated, token, matches, byUser, fetchFeedbackForUser]);

  const feedbackOf = (id?: string) => (id ? byUser[id] : undefined);

  const ratingLabel = (value: number | null | undefined) =>
    value !== null && value !== undefined ? `${value}` : "New";

  const handleSkillChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedSkillId(val === "all" ? "" : val);
  };

  const skillNames = (value: unknown): string[] => {
    if (!Array.isArray(value)) return [];
    return (value as (string | { name?: string })[])
      .map((s) => (typeof s === "string" ? s : s?.name || ""))
      .filter(Boolean);
  };

  const filteredMatches = matches.filter(m => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const fName = m.user?.profile?.firstName || m.firstName || "";
    const lName = m.user?.profile?.lastName || m.lastName || "";
    const name = (fName + " " + lName).toLowerCase();
    const taught = skillNames(m.directSkills || m.teachSkills);
    const learning = skillNames(m.reciprocalSkills || m.learnSkills);
    const haystack = [name, ...taught, ...learning].join(" ").toLowerCase();
    return haystack.includes(q);
  });

  // Placeholder tiles keep the layout stable during the first load instead of
  // collapsing the grid down to a lone centered spinner.
  const renderItems: (UserProfile | undefined)[] =
    matchesLoading && matches.length === 0
      ? Array.from({ length: 6 })
      : filteredMatches;

  return (
    <div className="min-h-screen bg-white font-sans flex text-black">
      <SideNav />
      <div className="flex-1 w-full md:ml-64 pb-28 md:pb-12">
        <div className="w-full max-w-md md:max-w-6xl mx-auto px-6 pt-12 md:pt-16">
          <div className="mb-10 md:mb-12">
            <h1 className="text-4xl md:text-5xl font-semibold text-black mb-2 tracking-tight">Explore</h1>
            <p className="text-[15px] md:text-lg text-black/80 font-medium">
              Find people to learn from and teach based on your skills.
            </p>
          </div>

          <div
            className="session-pause-banner mb-6 overflow-hidden rounded-xl border border-amber-300 bg-amber-50 py-3 text-amber-950 shadow-sm"
            role="status"
            aria-label="SkillLoop is pausing sessions."
          >
            <div className="session-pause-banner__track" aria-hidden="true">
              {[0, 1].map((item) => (
                <div className="session-pause-banner__message" key={item}>
                  <PauseCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Holiday Break (Dec 19 – Jan 3): Live sessions are paused and</span>
                  <span className="text-amber-700/70">will resume Monday, January 4, 2027.</span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative w-full mb-6">
            <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
              <Search className="h-6 w-6 text-black" strokeWidth={2} />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name or skill..."
              className="w-full pl-12 pr-4 py-3.5 bg-white border border-[#0ea5e9] rounded-2xl text-[15px] outline-none placeholder:text-slate-400 font-medium shadow-sm"
            />
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 mt-10 md:mt-12">
            <span className="text-[15px] md:text-lg font-semibold text-black">
              {matchesLoading && matches.length === 0 ? (
                <span className="inline-block h-6 w-28 rounded bg-slate-100 animate-pulse align-middle" />
              ) : (
                `${filteredMatches.length} Matches Found`
              )}
            </span>
            <div className="relative self-start md:self-auto">
              <select
                value={selectedSkillId || "all"}
                onChange={handleSkillChange}
                className="appearance-none bg-white border border-[#0ea5e9] text-black text-[15px] font-medium py-2 pl-4 pr-10 rounded-[6px] outline-none shadow-sm cursor-pointer hover:bg-slate-50 transition-colors"
              >
                <option value="all">All My Learning Goals</option>
                {profile?.learnSkills?.map(skill => (
                  <option key={skill.id} value={skill.id}>{skill.name}</option>
                ))}
              </select>
              <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none">
                <ChevronDown className="h-4 w-4 text-black" />
              </div>
            </div>
          </div>

          {error && !matchesLoading ? (
            <div className="text-center py-20">
              <p className="text-red-500 font-medium mb-4">{error}</p>
              <button
                onClick={async () => { setRefreshing(true); await fetchMatches("20", selectedSkillId); setRefreshing(false); }}
                disabled={refreshing}
                className="px-6 py-2 bg-[#0ea5e9] text-white rounded-lg font-bold disabled:opacity-50"
              >
                {refreshing ? <Loader2 size={14} className="animate-spin mx-auto" /> : "Retry"}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-1 lg:grid-cols-3 mx-auto gap-6 w-full">
              {renderItems.map((match, index) => {
                // Skeleton placeholder while the initial load is in flight.
                // The grid collapses to one column on mobile, so only the first
                // three are shown there and the full set appears from lg up.
                if (!match) {
                  return (
                    <div
                      key={`skeleton-${index}`}
                      className={`bg-white border border-slate-200 rounded-[12px] p-5 flex-col ${index >= 3 ? "hidden lg:flex" : "flex"}`}
                    >
                      <div className="flex items-start gap-3 mb-4">
                        <div className="w-13 h-13 rounded-lg bg-slate-100 animate-pulse shrink-0" />
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="h-5 w-32 rounded bg-slate-100 animate-pulse" />
                          <div className="h-3 w-44 rounded bg-slate-100 animate-pulse" />
                          <div className="h-3 w-28 rounded bg-slate-100 animate-pulse" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col gap-2 mt-1">
                        <div className="h-4 w-full rounded bg-slate-100 animate-pulse" />
                        <div className="h-4 w-3/4 rounded bg-slate-100 animate-pulse" />
                      </div>
                      <div className="flex gap-2 w-full lg:w-60 shrink-0 mt-4">
                        <div className="flex-1 h-9 rounded-[6px] bg-slate-100 animate-pulse" />
                        <div className="flex-1 h-9 rounded-[6px] bg-slate-100 animate-pulse" />
                      </div>
                    </div>
                  );
                }
                return (
                  <div
                    key={match.id || `match-${index}`}
                    className="bg-white border border-slate-200 rounded-[12px] p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col"
                  >
                    <div className="flex items-start gap-3 mb-4">
                      <div className="relative w-13 h-13 rounded-lg overflow-hidden shrink-0 bg-sky-100 flex items-center justify-center">
                        {(match.user?.profile?.avatarUrl || match.avatarUrl) ? (
                          <Image
                            src={match.user?.profile?.avatarUrl || match.avatarUrl}
                            alt={match.user?.profile?.firstName || match.firstName || "User"}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        ) : (
                          <span className="text-xl font-bold text-sky-600">
                            {(match.user?.profile?.firstName?.[0] || match.firstName?.[0] || "?").toUpperCase()}
                            {(match.user?.profile?.lastName?.[0] || match.lastName?.[0] || "").toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-lg font-semibold text-black truncate leading-tight">
                            {match.user?.profile?.firstName || match.firstName} {match.user?.profile?.lastName || match.lastName}
                          </h3>
                          <div className="flex items-center gap-1 shrink-0">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <span className="text-sm font-semibold text-black">
                              {ratingLabel(feedbackOf(match.user?.id || match.id)?.averageRating)}
                            </span>
                          </div>
                        </div>
                        <p className="text-[13px] text-slate-500 mt-0.5 truncate">
                          {match.user?.email || match.email || "No email available"}
                        </p>
                        <p className="text-[14px] text-black mt-0.5 truncate">
                          {match.user?.profile?.bio || match.bio || "No bio available"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-4 mt-1">
                      <div className="flex-1 min-w-0 flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-block bg-[#e0f2fe] text-[#0ea5e9] text-[13px] font-medium px-2.5 py-0.5 rounded-lg shrink-0">
                            Teaches:
                          </span>
                          <p className="text-[14px] font-medium text-black truncate">
                            {(match.directSkills || match.teachSkills || []).map((s: string | { name?: string }) => typeof s === "string" ? s : s?.name).filter(Boolean).join(", ")}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="inline-block bg-[#dcfce7] text-[#22c55e] text-[13px] font-medium px-2.5 py-0.5 rounded-lg shrink-0">
                            Learning:
                          </span>
                          <p className="text-[14px] font-medium text-black truncate">
                            {(match.reciprocalSkills || match.learnSkills || []).map((s: string | { name?: string }) => typeof s === "string" ? s : s?.name).filter(Boolean).join(", ")}
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-2 w-full lg:w-60 shrink-0">
                        {(() => {
                          const matchId = match.user?.id || match.id;
                          const isRequesting = requestingSessionId === matchId;
                          return (
                            <button
                              type="button"
                              onClick={() => {
                                setRequestingSessionId(matchId);
                                router.push("/explore/request?id=" + matchId);
                              }}
                              disabled={isRequesting}
                              className="flex-1 bg-[#0ea5e9] hover:bg-sky-500 text-white font-medium py-2 rounded-[6px] text-sm transition-colors text-center disabled:opacity-50"
                            >
                              {isRequesting ? <Loader2 size={14} className="animate-spin mx-auto" /> : "Request Session"}
                            </button>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => router.push("/profile/view?id=" + (match.user?.id || match.id))}
                          className="flex-1 bg-white border border-[#0ea5e9] text-black font-medium py-2 rounded-[6px] text-sm hover:bg-slate-50 transition-colors"
                        >
                          View Profile
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!matchesLoading && !error && filteredMatches.length === 0 && (
            <div className="text-center py-20 text-slate-500 font-medium">
              No matches found. Try updating your skills!
            </div>
          )}
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
