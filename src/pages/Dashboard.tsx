import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Edit, Trash2, Calendar, Clock, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Listing {
  id: string;
  name: string;
  description: string;
  calendly_link: string | null;
  google_calendar_link: string | null;
  created_at: string;
}

const getDaysUntilExpiry = (createdAt: string): number => {
  const created = new Date(createdAt);
  const expiryDate = new Date(created.getTime() + 30 * 24 * 60 * 60 * 1000);
  const now = new Date();
  const diffTime = expiryDate.getTime() - now.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

const ExpiryBadge = ({ createdAt }: { createdAt: string }) => {
  const daysLeft = getDaysUntilExpiry(createdAt);
  
  let variant: "default" | "secondary" | "destructive" | "outline" = "secondary";
  if (daysLeft <= 3) {
    variant = "destructive";
  } else if (daysLeft <= 7) {
    variant = "default";
  }
  
  return (
    <Badge variant={variant} className="flex items-center gap-1">
      <Clock className="h-3 w-3" />
      {daysLeft <= 0 ? "Expiring soon" : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`}
    </Badge>
  );
};

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [renewingId, setRenewingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    fetchMyListings();
  }, [user, navigate]);

  const fetchMyListings = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("listings")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setListings(data || []);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error loading listings",
        description: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from("listings").delete().eq("id", id);

      if (error) throw error;

      toast({
        title: "Listing deleted",
        description: "Your listing has been removed.",
      });

      fetchMyListings();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error deleting listing",
        description: error.message,
      });
    } finally {
      setDeleteId(null);
    }
  };

  const handleRenew = async (id: string) => {
    setRenewingId(id);
    try {
      const { error } = await supabase
        .from("listings")
        .update({ created_at: new Date().toISOString() })
        .eq("id", id);

      if (error) throw error;

      toast({
        title: "Listing renewed",
        description: "Your listing has been extended for another 30 days.",
      });

      fetchMyListings();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error renewing listing",
        description: error.message,
      });
    } finally {
      setRenewingId(null);
    }
  };

  if (!user) {
    return null;
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-2">Dashboard</h1>
        <p className="text-muted-foreground">Manage your listings and profile</p>
      </div>

      <Tabs defaultValue="listings">
        <TabsList>
          <TabsTrigger value="listings">My Listings</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
        </TabsList>

        <TabsContent value="listings" className="mt-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-semibold">Your Listings</h2>
            <Button asChild>
              <Link to="/create-listing">
                <Plus className="mr-2 h-4 w-4" />
                Create Listing
              </Link>
            </Button>
          </div>

          {loading ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <Card key={i}>
                  <CardHeader>
                    <div className="flex justify-between items-start gap-4">
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-6 w-2/3" />
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-5/6" />
                      </div>
                      <div className="flex gap-2">
                        <Skeleton className="h-9 w-9" />
                        <Skeleton className="h-9 w-9" />
                        <Skeleton className="h-9 w-9" />
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              ))}
            </div>
          ) : listings.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground mb-4">You haven't created any listings yet</p>
                <Button asChild>
                  <Link to="/create-listing">Create Your First Listing</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {listings.map((listing) => (
                <Card key={listing.id}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 flex-wrap">
                          <CardTitle>{listing.name}</CardTitle>
                          <ExpiryBadge createdAt={listing.created_at} />
                        </div>
                        <CardDescription className="mt-2 line-clamp-2">
                          {listing.description}
                        </CardDescription>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRenew(listing.id)}
                          disabled={renewingId === listing.id}
                          title="Renew for 30 days"
                        >
                          <RefreshCw className={`h-4 w-4 ${renewingId === listing.id ? "animate-spin" : ""}`} />
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/edit-listing/${listing.id}`}>
                            <Edit className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDeleteId(listing.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                      {listing.calendly_link && (
                        <a
                          href={listing.calendly_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 hover:text-primary"
                        >
                          <Calendar className="h-4 w-4" />
                          Calendly
                        </a>
                      )}
                      {listing.google_calendar_link && (
                        <a
                          href={listing.google_calendar_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 hover:text-primary"
                        >
                          <Calendar className="h-4 w-4" />
                          Google Calendar
                        </a>
                      )}
                      {(listing.calendly_link || listing.google_calendar_link) && <span>•</span>}
                      <span>Created {new Date(listing.created_at).toLocaleDateString()}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="profile" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Profile Settings</CardTitle>
              <CardDescription>
                Manage your profile information and default settings
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild>
                <Link to="/profile">Edit Profile</Link>
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Listing</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this listing? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && handleDelete(deleteId)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Dashboard;
