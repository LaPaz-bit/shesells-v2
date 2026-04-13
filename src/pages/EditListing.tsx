import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { z } from "zod";

const calendlySchema = z.string().trim().url("Must be a valid URL").refine(
  (url) => url.startsWith("https://calendly.com/"),
  "Must be a Calendly link (https://calendly.com/...)"
);

const googleCalendarSchema = z.string().trim().url("Must be a valid URL").refine(
  (url) => url.startsWith("https://calendar.google.com/calendar/appointments/") || url.startsWith("https://calendar.app.google/"),
  "Must be a Google Calendar link (https://calendar.app.google/... or https://calendar.google.com/calendar/appointments/...)"
);

const listingSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name must be less than 100 characters"),
  description: z.string().trim().min(1, "Description is required").max(1000, "Description must be less than 1000 characters"),
  calendly_link: z.string().trim().optional().or(z.literal("")),
  google_calendar_link: z.string().trim().optional().or(z.literal("")),
}).refine(
  (data) => (data.calendly_link && data.calendly_link.length > 0) || (data.google_calendar_link && data.google_calendar_link.length > 0),
  { message: "At least one scheduling link is required (Calendly or Google Calendar)", path: ["scheduling"] }
);

const EditListing = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [calendlyLink, setCalendlyLink] = useState("");
  const [googleCalendarLink, setGoogleCalendarLink] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }

    if (id) {
      fetchListing(id);
    }
  }, [user, id, navigate]);

  const fetchListing = async (listingId: string) => {
    try {
      const { data, error } = await supabase
        .from("listings")
        .select("*")
        .eq("id", listingId)
        .eq("user_id", user!.id)
        .single();

      if (error) throw error;

      setName(data.name);
      setDescription(data.description);
      setCalendlyLink(data.calendly_link || "");
      setGoogleCalendarLink(data.google_calendar_link || "");
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error loading listing",
        description: error.message,
      });
      navigate("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setIsLoading(true);

    try {
      // First validate the base schema
      listingSchema.parse({ 
        name, 
        description, 
        calendly_link: calendlyLink, 
        google_calendar_link: googleCalendarLink 
      });

      // Then validate individual link formats if provided
      if (calendlyLink) {
        const calendlyResult = calendlySchema.safeParse(calendlyLink);
        if (!calendlyResult.success) {
          setErrors({ calendly_link: calendlyResult.error.errors[0].message });
          setIsLoading(false);
          return;
        }
      }

      if (googleCalendarLink) {
        const googleResult = googleCalendarSchema.safeParse(googleCalendarLink);
        if (!googleResult.success) {
          setErrors({ google_calendar_link: googleResult.error.errors[0].message });
          setIsLoading(false);
          return;
        }
      }

      const { error } = await supabase
        .from("listings")
        .update({
          name,
          description,
          calendly_link: calendlyLink || null,
          google_calendar_link: googleCalendarLink || null,
        })
        .eq("id", id)
        .eq("user_id", user!.id);

      if (error) throw error;

      toast({
        title: "Listing updated",
        description: "Your changes have been saved.",
      });

      navigate("/dashboard");
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        error.errors.forEach((err) => {
          if (err.path[0]) {
            newErrors[err.path[0].toString()] = err.message;
          }
        });
        setErrors(newErrors);
      } else {
        toast({
          variant: "destructive",
          title: "Error updating listing",
          description: error.message,
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (!user || loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center py-12">Loading...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>Edit Listing</CardTitle>
            <CardDescription>Update your listing details</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="name">Listing Name *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
              </div>

              <div className="space-y-4">
                <div className="space-y-1">
                  <Label className="text-base font-medium">Scheduling Links *</Label>
                  <p className="text-sm text-muted-foreground">
                    Provide at least one scheduling link (Calendly or Google Calendar)
                  </p>
                  {errors.scheduling && (
                    <p className="text-sm text-destructive">{errors.scheduling}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="calendly_link">Calendly Link</Label>
                  <Input
                    id="calendly_link"
                    type="url"
                    value={calendlyLink}
                    onChange={(e) => setCalendlyLink(e.target.value)}
                    placeholder="https://calendly.com/yourname/meeting"
                  />
                  {errors.calendly_link && (
                    <p className="text-sm text-destructive">{errors.calendly_link}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="google_calendar_link">Google Calendar Appointment Link</Label>
                  <Input
                    id="google_calendar_link"
                    type="text"
                    value={googleCalendarLink}
                    onChange={(e) => setGoogleCalendarLink(e.target.value)}
                    placeholder="https://calendar.google.com/calendar/appointments/..."
                  />
                  {errors.google_calendar_link && (
                    <p className="text-sm text-destructive">{errors.google_calendar_link}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={6}
                  required
                />
                {errors.description && (
                  <p className="text-sm text-destructive">{errors.description}</p>
                )}
              </div>

              <div className="flex gap-4">
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? "Saving..." : "Save Changes"}
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate("/dashboard")}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default EditListing;
