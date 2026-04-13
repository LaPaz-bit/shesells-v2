import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

export interface ListingWithProfile {
  id: string;
  name: string;
  description: string;
  calendly_link: string | null;
  google_calendar_link: string | null;
  created_at: string;
  user_id: string;
  profiles: {
    name: string;
    display_name: string | null;
    avatar_url: string | null;
  } | null;
}

/**
 * Fetches all listings with their author profile, and keeps the result fresh
 * via a realtime subscription on `listings` and `profiles`.
 *
 * Centralizing this means individual pages don't have to manage subscriptions
 * or worry about JSX/effect interleaving.
 */
export function useListings() {
  const [listings, setListings] = useState<ListingWithProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchListings = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("listings")
        .select(
          `*,
          profiles (
            name,
            display_name,
            avatar_url
          )`
        )
        .order("created_at", { ascending: false });

      if (error) throw error;
      setListings((data ?? []) as ListingWithProfile[]);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      toast({
        variant: "destructive",
        title: "Error loading listings",
        description: message,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchListings();

    const channel = supabase
      .channel("listings-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "listings" },
        () => void fetchListings()
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "profiles" },
        () => void fetchListings()
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchListings]);

  return { listings, loading, refetch: fetchListings };
}
