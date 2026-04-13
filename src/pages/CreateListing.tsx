import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { z } from "zod";
import { celebrate } from "@/lib/celebrate";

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

const CreateListing = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [calendlyLink, setCalendlyLink] = useState("");
  const [googleCalendarLink, setGoogleCalendarLink] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }

    // Fetch user's default scheduling links if available
    const fetchProfile = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("default_calendly_link, default_google_calendar_link")
        .eq("id", user.id)
        .single();

      if (data?.default_calendly_link) {
        setCalendlyLink(data.default_calendly_link);
      }
      if (data?.default_google_calendar_link) {
        setGoogleCalendarLink(data.default_google_calendar_link);
      }
    };

    fetchProfile();
  }, [user, navigate]);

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

      const { data, error } = await supabase
        .from("listings")
        .insert([
          {
            user_id: user!.id,
            name,
            description,
            calendly_link: calendlyLink || null,
            google_calendar_link: googleCalendarLink || null,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      celebrate();
      toast({
        title: "Listing created ✨",
        description: "Your listing is live for the community.",
      });

      navigate(`/listings/${data.id}`);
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
          title: "Error creating listing",
          description: error.message,
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) {
    return null;
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>Create a Listing</CardTitle>
            <CardDescription>
              Share what kind of sales roleplay practice you're looking for
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="name">Listing Name *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Practice cold calls – SaaS SDR"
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
                  placeholder="Describe what kind of roleplay you're looking for, your experience level, what scenarios you want to practice..."
                  rows={6}
                  required
                />
                {errors.description && (
                  <p className="text-sm text-destructive">{errors.description}</p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? "Creating..." : "Create Listing"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CreateListing;
