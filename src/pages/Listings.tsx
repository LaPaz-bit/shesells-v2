import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Calendar, RefreshCw, Sparkles } from "lucide-react";
import { useListings, type ListingWithProfile } from "@/hooks/use-listings";
import { usePullToRefresh } from "@/hooks/use-pull-to-refresh";

const SKELETON_COUNT = 6;

function ListingsHeader({
  searchQuery,
  onSearchChange,
}: {
  searchQuery: string;
  onSearchChange: (value: string) => void;
}) {
  return (
    <div className="mb-8">
      <h1 className="text-4xl font-bold mb-4">Browse Listings</h1>
      <p className="text-muted-foreground mb-6">
        Browse and find roleplay partners for your practice needs
      </p>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search listings..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-10"
        />
      </div>
    </div>
  );
}

function ListingsSkeletonGrid() {
  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
        <Card key={i} className="flex flex-col">
          <CardHeader>
            <Skeleton className="h-6 w-3/4" />
            <div className="flex items-center gap-2 mt-2">
              <Skeleton className="h-6 w-6 rounded-full" />
              <Skeleton className="h-4 w-24" />
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col gap-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-10 w-full mt-4" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ListingsEmptyState({ searching }: { searching: boolean }) {
  return (
    <Card className="border-dashed">
      <CardContent className="py-16 text-center flex flex-col items-center gap-4">
        <div className="h-14 w-14 rounded-full bg-secondary/40 flex items-center justify-center">
          <Sparkles className="h-7 w-7 text-primary" />
        </div>
        <div>
          <h3 className="font-heading text-xl mb-1">
            {searching ? "Nothing matches that search" : "No listings yet"}
          </h3>
          <p className="text-muted-foreground text-sm max-w-sm">
            {searching
              ? "Try a different keyword, or be the one to post a session for it."
              : "Be the first to invite the community to a roleplay practice."}
          </p>
        </div>
        <Button asChild>
          <Link to="/create-listing">Create a Listing</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function ListingCard({ listing }: { listing: ListingWithProfile }) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle>{listing.name}</CardTitle>
        <CardDescription className="flex items-center gap-2 mt-2">
          {listing.profiles?.avatar_url && (
            <img
              src={listing.profiles.avatar_url}
              alt={listing.profiles.name}
              className="w-6 h-6 rounded-full object-cover"
            />
          )}
          <Link
            to={`/profile/${listing.user_id}`}
            className="hover:text-primary hover:underline transition-colors"
          >
            by {listing.profiles?.display_name || listing.profiles?.name}
          </Link>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col">
        <p className="text-sm text-muted-foreground mb-4 line-clamp-3 flex-1">
          {listing.description}
        </p>
        <Button asChild className="w-full mt-auto">
          <Link to={`/listings/${listing.id}`}>
            <Calendar className="mr-2 h-4 w-4" />
            View Details
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function PullIndicator({
  pull,
  threshold,
  refreshing,
}: {
  pull: number;
  threshold: number;
  refreshing: boolean;
}) {
  if (pull <= 0 && !refreshing) return null;
  return (
    <div className="flex items-center justify-center -mt-4 mb-2 text-muted-foreground text-xs gap-2">
      <RefreshCw
        className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
        style={{
          transform: !refreshing
            ? `rotate(${(pull / threshold) * 180}deg)`
            : undefined,
        }}
      />
      {refreshing
        ? "Refreshing…"
        : pull >= threshold
          ? "Release to refresh"
          : "Pull to refresh"}
    </div>
  );
}

export default function Listings() {
  const { listings, loading, refetch } = useListings();
  const [searchQuery, setSearchQuery] = useState("");
  const { pull, refreshing, threshold } = usePullToRefresh({ onRefresh: refetch });

  const filteredListings = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return listings;
    return listings.filter(
      (listing) =>
        listing.name.toLowerCase().includes(query) ||
        listing.description.toLowerCase().includes(query)
    );
  }, [listings, searchQuery]);

  const containerStyle = {
    transform: pull ? `translateY(${pull * 0.5}px)` : undefined,
    transition: pull ? "none" : "transform 200ms ease",
  } as const;

  return (
    <div className="container mx-auto px-4 py-8" style={containerStyle}>
      <PullIndicator pull={pull} threshold={threshold} refreshing={refreshing} />

      <ListingsHeader searchQuery={searchQuery} onSearchChange={setSearchQuery} />

      {loading ? (
        <ListingsSkeletonGrid />
      ) : filteredListings.length === 0 ? (
        <ListingsEmptyState searching={searchQuery.length > 0} />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredListings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      )}
    </div>
  );
}
