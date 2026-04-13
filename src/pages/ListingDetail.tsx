import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, ArrowLeft, ExternalLink, User } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";

interface Listing {
  id: string;
  name: string;
  description: string;
  calendly_link: string | null;
  google_calendar_link: string | null;
  created_at: string;
  user_id: string;
  profiles: {
    id: string;
    name: string;
    display_name: string | null;
  };
}

const ListingDetail = () => {
  const { id } = useParams();
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      fetchListing(id);
    }
  }, [id]);

  const fetchListing = async (listingId: string) => {
    try {
      const { data, error } = await supabase
        .from("listings")
        .select(`
          *,
          profiles (
            id,
            name,
            display_name
          )
        `)
        .eq("id", listingId)
        .single();

      if (error) throw error;
      setListing(data);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error loading listing",
        description: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Skeleton className="h-10 w-32 mb-6" />
        <div className="max-w-3xl">
          <Card>
            <CardHeader>
              <Skeleton className="h-9 w-2/3 mb-2" />
              <Skeleton className="h-4 w-40" />
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
              <div className="pt-4 border-t space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground mb-4">Listing not found</p>
            <Button asChild>
              <Link to="/listings">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Listings
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <Button variant="outline" asChild className="mb-6">
        <Link to="/listings">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Listings
        </Link>
      </Button>

      <div className="max-w-3xl">
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl">{listing.name}</CardTitle>
            <CardDescription className="flex items-center gap-2 text-base">
              <User className="h-4 w-4" />
              by {listing.profiles.display_name || listing.profiles.name}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <h3 className="font-semibold mb-2">Description</h3>
              <p className="text-muted-foreground whitespace-pre-wrap">
                {listing.description}
              </p>
            </div>

            <div className="pt-4 border-t space-y-3">
              {listing.calendly_link && (
                <Button size="lg" className="w-full" asChild>
                  <a
                    href={listing.calendly_link}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Calendar className="mr-2 h-5 w-5" />
                    Schedule via Calendly
                    <ExternalLink className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              )}
              {listing.google_calendar_link && (
                <Button size="lg" className="w-full" variant={listing.calendly_link ? "outline" : "default"} asChild>
                  <a
                    href={listing.google_calendar_link}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Calendar className="mr-2 h-5 w-5" />
                    Schedule via Google Calendar
                    <ExternalLink className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              )}
            </div>

            <p className="text-sm text-muted-foreground text-center">
              Created {new Date(listing.created_at).toLocaleDateString()}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ListingDetail;
