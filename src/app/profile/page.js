"use client";

import { useEffect, useState } from "react";
import { useApi } from "@/lib/api";
import {
  extractId,
  requestAndDownloadCertificate,
} from "@/lib/certificates";
import { UserProfile, useUser } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { motion } from "framer-motion";
import {
  Edit2,
  X,
  ChessPawn,
  Mail,
  BookOpen,
  GraduationCap,
  Trophy,
  MailCheck,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Calendar,
} from "lucide-react";
import { SiChessdotcom } from "react-icons/si";
import ChessRatingCard from "@/components/ChessRatingCard";
import CustomProfileForm from "@/components/profile/CustomProfileForm";
import { userProfileAppearance } from "@/lib/clerkAppearance";
import ChessGridBackground from "@/components/ChessGridBackground";

export default function ProfilePage() {
  const { isLoaded, user: clerkUser } = useUser();
  const fetchApi = useApi();

  const [profile, setProfile] = useState(null);
  const [myApplication, setMyApplication] = useState(null);
  const [certificates, setCertificates] = useState([]);
  const [certNameInputs, setCertNameInputs] = useState({});
  const [downloadingRegId, setDownloadingRegId] = useState(null);
  const [certButtonLabel, setCertButtonLabel] = useState("Preparing...");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showOnboardingModal, setShowOnboardingModal] = useState(false);
  const [chessError, setChessError] = useState(false);
  const [isLinking, setIsLinking] = useState(false);

  useEffect(() => {
    if (isLoaded && clerkUser) loadProfile();
    else if (isLoaded && !clerkUser) setLoading(false);
  }, [isLoaded]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get("onboarding") === "true") {
        setShowOnboardingModal(true);
      }
      if (urlParams.get("chesscom_error") === "already_linked") {
        setTimeout(() => {
          toast.error(
            "This Chess.com account is already linked to another user's profile.",
          );
        }, 1000);
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname,
        );
      }
      if (urlParams.get("chesscom_linked") === "true") {
        setTimeout(() => {
          toast.success("Chess.com account successfully linked!");
        }, 1000);
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname,
        );
      }
    }
  }, []);

  useEffect(() => {
    const locked = isEditing || showOnboardingModal;
    document.documentElement.style.overflow = locked ? "hidden" : "unset";
    document.body.style.overflow = locked ? "hidden" : "unset";
    return () => {
      document.documentElement.style.overflow = "unset";
      document.body.style.overflow = "unset";
    };
  }, [isEditing, showOnboardingModal]);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const [data, appRes, certRes] = await Promise.all([
        fetchApi("/users/me"),
        fetchApi("/recruitment/my-application").catch(() => null),
        fetchApi("/certificates/my").catch(() => null),
      ]);
      if (data.success) setProfile(data.user);
      if (appRes?.myApplication) setMyApplication(appRes.myApplication);
      if (certRes?.success && Array.isArray(certRes.certificates)) {
        setCertificates(certRes.certificates);
        const initialInputs = {};
        certRes.certificates.forEach((c) => {
          const regKey = extractId(c.registrationId);
          initialInputs[regKey] =
            c.participantName || data?.user?.userName || "";
        });
        setCertNameInputs(initialInputs);
      }
    } catch (err) {
      toast.error(err.message || "Failed to load profile");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadCertificate = async (cert) => {
    const regKey = extractId(cert.registrationId);
    const chosenName = certNameInputs[regKey] ?? cert.participantName ?? "";

    try {
      setDownloadingRegId(regKey);
      setCertButtonLabel("Preparing...");

      const updatedCert = await requestAndDownloadCertificate({
        fetchApi,
        registrationId: regKey,
        name: chosenName,
        onStatusChange: (statusText) => setCertButtonLabel(statusText),
      });

      if (updatedCert) {
        setCertificates((prev) =>
          prev.map((item) =>
            extractId(item.registrationId) === regKey
              ? {
                  ...item,
                  ...updatedCert,
                  registrationId: regKey,
                  eventId: item.eventId || updatedCert.eventId,
                }
              : item,
          ),
        );
        if (updatedCert.participantName) {
          setCertNameInputs((prev) => ({
            ...prev,
            [regKey]: updatedCert.participantName,
          }));
        }
      }
    } catch (err) {
      toast.error(err.message || "Failed to download certificate");
    } finally {
      setDownloadingRegId(null);
    }
  };

  const handleLinkChesscom = async () => {
    try {
      setIsLinking(true);
      const res = await fetchApi("/auth/chesscom/login", { method: "POST" });
      if (res.authorizeUrl) {
        window.location.href = res.authorizeUrl;
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to initiate Chess.com linking.");
      setIsLinking(false);
    }
  };

  if (!isLoaded || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050505]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-white/10 border-t-[var(--brand-crimson)] rounded-full animate-spin" />
          <p className="text-white/30 text-xs uppercase tracking-[0.3em]">
            Loading…
          </p>
        </div>
      </div>
    );
  }

  const chess = profile?.chessAccounts?.chessCom;

  const recruitmentPath =
    myApplication?.status &&
    !["DRAFT", "PAYMENT_FAILED"].includes(myApplication.status)
      ? "/recruitment/dashboard"
      : "/recruitment";

  return (
    <div className="relative min-h-screen bg-[#050505] text-white font-sans overflow-hidden">
      <div className="absolute inset-0 z-0">
        <ChessGridBackground />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-6 md:px-8 lg:pr-[70px] pt-32 pb-24">
        {profile && !isEditing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
            className="flex flex-col gap-8"
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full rounded-2xl border border-white/10 bg-white/[0.02] backdrop-blur-md overflow-hidden p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
            >
              <div className="flex flex-col md:flex-row items-start md:items-center gap-6 min-w-0 flex-1 w-full">
                <div className="relative w-24 h-24 md:w-28 md:h-28 rounded-full overflow-hidden border-2 border-white/20 shrink-0 shadow-lg shadow-black/50">
                  <Image
                    src={clerkUser?.imageUrl || "/profile_placeholder.jpg"}
                    alt="Avatar"
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-col gap-2 min-w-0 flex-1 w-full">
                  <div className="flex items-center gap-3 w-full min-w-0">
                    <h1 className="text-3xl md:text-4xl font-semibold font-pezula tracking-wide text-white truncate w-full">
                      {profile.userName || clerkUser?.fullName || "Player"}
                    </h1>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-white/50 text-sm w-full min-w-0">
                    {profile.email && (
                      <div className="flex items-center gap-1.5 bg-white/5 px-3 py-1.5 rounded-full min-w-0">
                        <Mail size={14} className="opacity-70 shrink-0" />
                        <span className="truncate">{profile.email}</span>
                      </div>
                    )}
                    {profile.collegeEmail && (
                      <div className="flex items-center gap-1.5 text-[#ff3333]/90 bg-[#ff3333]/10 px-3 py-1.5 rounded-full min-w-0 max-w-full">
                        <MailCheck size={14} className="opacity-70 shrink-0" />
                        <span className="truncate">{profile.collegeEmail}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 shrink-0 w-full md:w-auto md:self-end mt-4 md:mt-0">
                <div className="flex flex-wrap items-center gap-3 w-full">
                  {profile.isOnboardingComplete && (
                    <button
                      onClick={() => setIsEditing(true)}
                      className="flex-1 flex justify-center items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wider border border-white/10 text-white/70 hover:text-white hover:bg-white/5 rounded-lg transition-all shadow-sm"
                    >
                      <Edit2 size={14} /> Edit Profile
                    </button>
                  )}
                  <Link
                    href="/leaderboard"
                    className="flex-1 flex justify-center items-center gap-2 px-4 py-2 text-xs font-semibold tracking-wider uppercase border border-white/10 text-white/70 hover:text-white hover:bg-white/5 rounded-lg transition-all shadow-sm"
                  >
                    <Trophy size={14} /> Leaderboard
                  </Link>
                </div>
                <div className="flex flex-wrap items-center gap-3 w-full">
                  <Link
                    href="/events"
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold tracking-wider uppercase bg-[#c21818]/90 text-white hover:bg-[#c21818] rounded-lg transition-all shadow-[0_0_15px_rgba(194,24,24,0.3)]"
                  >
                    Events
                  </Link>
                  {certificates.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        document
                          .getElementById("e-certificates")
                          ?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="flex-1 flex items-center justify-center px-4 py-2 text-xs font-semibold tracking-wider uppercase border border-[#c21818]/50 bg-[#c21818]/15 text-white hover:bg-[#c21818]/30 rounded-lg transition-all cursor-pointer whitespace-nowrap"
                    >
                      {certificates.length === 1
                        ? "E-Certificate"
                        : `E-Certificates (${certificates.length})`}
                    </button>
                  )}
                </div>
              </div>
            </motion.div>

            {!profile.isOnboardingComplete && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-4 rounded-xl border border-[#c21818]/30 bg-[#c21818]/10 backdrop-blur-md"
              >
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#ff3333] mb-1">
                    Action Required
                  </p>
                  <p className="text-white/70 text-sm">
                    Complete your club setup to appear on the leaderboard and
                    access all features.
                  </p>
                </div>
                <button
                  onClick={() => setShowOnboardingModal(true)}
                  className="shrink-0 px-5 py-2 text-xs font-bold uppercase tracking-widest bg-[#c21818] text-white hover:bg-[#a11414] rounded-lg transition-colors shadow-lg w-full sm:w-auto"
                >
                  Complete Profile
                </button>
              </motion.div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: 0.12,
                  duration: 0.5,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="flex flex-col gap-6"
              >
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] backdrop-blur-md p-6">
                  <h2 className="text-s font-normal font-pezula tracking-[0.1em] uppercase text-white/70 mb-6 flex items-center gap-2">
                    Profile Details
                  </h2>
                  <div className="flex flex-col gap-5">
                    <div className="flex items-center justify-between group">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-white/50">
                          <Trophy size={16} />
                        </div>
                        <div>
                          <p className="text-[10px] normalcase tracking-wider text-white/40 mb-0.5">
                            Club Rank
                          </p>
                          <p className="text-sm font-semibold text-white/90">
                            {(() => {
                              if (!profile.ranks) return "Unranked";
                              let bestRank = Infinity;
                              let bestMode = "";
                              ["rapid", "blitz", "bullet"].forEach((mode) => {
                                if (
                                  profile.ranks[mode]?.rank &&
                                  profile.ranks[mode].rank < bestRank
                                ) {
                                  bestRank = profile.ranks[mode].rank;
                                  bestMode = mode;
                                }
                              });
                              if (bestRank === Infinity) return "Unranked";
                              const modeStr =
                                bestMode.charAt(0).toUpperCase() +
                                bestMode.slice(1);
                              return `#${bestRank} in ${modeStr}`;
                            })()}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="w-full h-px bg-white/5" />

                    <div className="flex items-center justify-between group gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-white/50 shrink-0">
                          <SiChessdotcom size={16} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[10px] tracking-wider text-white/40 uppercase">
                              Chess.com
                            </span>
                            {chess?.username &&
                              (chess?.verified ? (
                                <CheckCircle2
                                  size={13}
                                  className="text-emerald-400 fill-emerald-400/20 shrink-0"
                                  title="Verified Chess.com Account"
                                />
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[9px] font-mono font-medium text-amber-400/90 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded-full">
                                  <AlertCircle size={9} /> Unverified
                                </span>
                              ))}
                          </div>
                          <p className="text-sm font-semibold text-white/90 truncate">
                            {chess?.username
                              ? `@${chess.username}`
                              : "Not linked"}
                          </p>
                        </div>
                      </div>
                      {(!chess?.username || !chess?.verified) &&
                        profile.isOnboardingComplete && (
                          <button
                            onClick={handleLinkChesscom}
                            disabled={isLinking}
                            className="text-[11px] font-medium tracking-wide px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/90 hover:text-white border border-white/10 hover:border-white/20 transition-all duration-200 shrink-0 disabled:opacity-50 cursor-pointer"
                          >
                            {isLinking
                              ? "Redirecting..."
                              : chess?.username && !chess?.verified
                                ? "Verify"
                                : "Link"}
                          </button>
                        )}
                    </div>

                    <div className="w-full h-px bg-white/5" />

                    <div className="flex items-center justify-between group">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-white/50">
                          <BookOpen size={16} />
                        </div>
                        <div>
                          <p className="text-[10px] normalcase tracking-wider text-white/40 mb-0.5">
                            Branch
                          </p>
                          <p className="text-sm font-semibold text-white/90">
                            {profile.branch || "—"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="w-full h-px bg-white/5" />

                    <div className="flex items-center justify-between group">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-white/50">
                          <GraduationCap size={16} />
                        </div>
                        <div>
                          <p className="text-[10px] normalcase tracking-wider text-white/40 mb-0.5">
                            Year
                          </p>
                          <p className="text-sm font-semibold text-white/90">
                            {profile.year
                              ? profile.year === 5
                                ? "Passed"
                                : `Year ${profile.year}`
                              : "—"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: 0.18,
                  duration: 0.5,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="lg:col-span-2 flex flex-col gap-6"
              >
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] backdrop-blur-md p-6 h-full">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-s font-normal font-pezula tracking-[0.1em] uppercase text-white/70 flex items-center gap-4">
                      <SiChessdotcom size={14} /> Chess.com Ratings
                    </h2>
                    {chessError && (
                      <div className="flex items-center gap-1.5 text-[#ff3333]">
                        <AlertTriangle size={14} />
                        <span className="text-[10px] font-bold uppercase tracking-widest">
                          Invalid Username
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 h-auto md:h-[calc(100%-2.5rem)]">
                    <div className="flex flex-col gap-3">
                      <ChessRatingCard
                        username={chess?.username}
                        timeClass="Blitz"
                        currentRating={chess?.ratings?.blitz}
                        onError={() => setChessError(true)}
                      />
                      <ChessRatingCard
                        username={chess?.username}
                        timeClass="Bullet"
                        currentRating={chess?.ratings?.bullet}
                        onError={() => setChessError(true)}
                      />
                    </div>

                    <ChessRatingCard
                      username={chess?.username}
                      timeClass="Rapid"
                      currentRating={chess?.ratings?.rapid}
                      variant="hero"
                      onError={() => setChessError(true)}
                    />
                  </div>
                </div>
              </motion.div>
            </div>

            <motion.div
              id="e-certificates"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: 0.22,
                duration: 0.5,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="rounded-2xl border border-white/10 bg-white/[0.02] backdrop-blur-md p-6"
            >
              <h2 className="text-s font-normal font-pezula tracking-[0.1em] uppercase text-white/70 mb-4">
                E-Certificates
              </h2>
              {certificates.length > 0 ? (
                <div className="divide-y divide-white/5 border-t border-white/5">
                  {certificates.map((cert) => {
                    const regKey = extractId(cert.registrationId);
                    const isBusy = downloadingRegId === regKey;
                    const canChangeName =
                      cert.canChangeName ??
                      (!cert.isCustomName &&
                        (cert.nameChangeCount ?? 0) < 1 &&
                        (cert.generationCount ?? 0) < 2);
                    const sectionDisplay =
                      cert.section === "womens" || cert.section === "women"
                        ? "Women's"
                        : cert.section;

                    return (
                      <div
                        key={regKey}
                        className="py-4 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {cert.eventId?.title || "En-Passant Event"}
                          </p>
                          <p className="text-xs text-white/45 uppercase tracking-wider mt-0.5">
                            {sectionDisplay} Section &bull; {cert.bracket} Bracket
                          </p>
                          <p className="text-[11px] text-white/35 mt-1">
                            {canChangeName
                              ? "You can customize this name once."
                              : "Name locked — ready to download."}
                          </p>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
                          <input
                            type="text"
                            disabled={!canChangeName || isBusy}
                            value={certNameInputs[regKey] ?? ""}
                            onChange={(e) =>
                              setCertNameInputs((prev) => ({
                                ...prev,
                                [regKey]: e.target.value,
                              }))
                            }
                            placeholder="Name on certificate"
                            maxLength={80}
                            className="w-full sm:w-56 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-[#c21818]/70 disabled:opacity-60 disabled:cursor-not-allowed"
                          />
                          <button
                            type="button"
                            disabled={Boolean(downloadingRegId)}
                            onClick={() => handleDownloadCertificate(cert)}
                            className="px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-[#c21818]/90 hover:bg-[#c21818] text-white rounded-lg transition-colors disabled:opacity-50 cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            {isBusy ? certButtonLabel : "Download Certificate"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="pt-4 border-t border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-sm text-white/50">
                    No E-Certificates issued yet. Your participation
                    certificates will appear here if you have attented events.
                  </p>
                  <Link
                    href="/events"
                    className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold uppercase tracking-wider border border-white/10 text-white/80 hover:text-white hover:bg-white/5 rounded-lg transition-colors shrink-0 self-start sm:self-auto"
                  >
                    Browse Events
                  </Link>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </div>

      {profile && isEditing && (
        <div
          className="fixed inset-0 z-40 flex items-start justify-center bg-black/65 backdrop-blur-sm p-4 pt-24 sm:p-6 sm:pt-28 overflow-y-auto"
          data-lenis-prevent="true"
        >
          <div className="relative my-auto w-full max-w-[850px] h-[min(620px,85vh)] flex justify-center">
            <button
              onClick={() => setIsEditing(false)}
              className="absolute top-3 right-3 md:top-4 md:right-4 z-[60] text-gray-400 hover:text-white p-2 rounded-full hover:bg-white/10 transition-colors"
              title="Close"
            >
              <X size={20} />
            </button>
            <UserProfile routing="virtual" appearance={userProfileAppearance}>
              <UserProfile.Page label="account" />
              <UserProfile.Page
                label="En Passant"
                labelIcon={<SiChessdotcom size={14} />}
                url="en-passant"
              >
                <CustomProfileForm />
              </UserProfile.Page>
              <UserProfile.Page label="security" />
            </UserProfile>
          </div>
        </div>
      )}

      {showOnboardingModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 sm:p-6 overflow-y-auto"
          data-lenis-prevent="true"
        >
          <div className="relative my-auto w-full max-w-[32rem] bg-[#0A0A0A] border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
            <button
              onClick={() => setShowOnboardingModal(false)}
              className="absolute top-4 right-4 z-10 text-white/40 hover:text-white p-2 rounded-full hover:bg-white/10 transition-colors"
              title="Close"
            >
              <X size={20} />
            </button>
            <CustomProfileForm />
          </div>
        </div>
      )}
    </div>
  );
}
