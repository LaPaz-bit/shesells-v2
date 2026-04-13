import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";

const IntroVideo = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [videoEnded, setVideoEnded] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [calendlyLink, setCalendlyLink] = useState("");
  const [googleCalendarLink, setGoogleCalendarLink] = useState("");
  const [skoolProfile, setSkoolProfile] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [hasExistingProfile, setHasExistingProfile] = useState(false);

  useEffect(() => {
    // Check if user already has profile links
    const checkExistingProfile = async () => {
      if (!user) return;
      const { data } = await supabase
        .from("profiles")
        .select("default_calendly_link, default_google_calendar_link, skool_profile")
        .eq("id", user.id)
        .single();
      
      // User has existing profile if they have skool AND at least one scheduling link
      if ((data?.default_calendly_link || data?.default_google_calendar_link) && data?.skool_profile) {
        setHasExistingProfile(true);
      }
    };
    
    checkExistingProfile();
  }, [user]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // Loom sends postMessage events
      if (event.origin === 'https://www.loom.com') {
        try {
          const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
          if (data.event === 'ended' || data.type === 'ended') {
            setVideoEnded(true);
          }
        } catch (e) {
          // Ignore parse errors
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleGetStarted = () => {
    // If user already has profile setup, just go to dashboard
    if (hasExistingProfile) {
      navigate("/dashboard");
    } else {
      setDialogOpen(true);
    }
  };

  const hasAtLeastOneSchedulingLink = calendlyLink.trim() || googleCalendarLink.trim();

  const handleSaveAndContinue = async () => {
    if (!skoolProfile.trim()) {
      toast({
        title: "Required Field Missing",
        description: "Please enter your Skool profile link to continue.",
        variant: "destructive",
      });
      return;
    }

    if (!hasAtLeastOneSchedulingLink) {
      toast({
        title: "Scheduling Link Required",
        description: "Please enter at least one scheduling link (Calendly or Google Calendar).",
        variant: "destructive",
      });
      return;
    }

    // Validate Calendly link format if provided
    if (calendlyLink.trim() && !calendlyLink.trim().startsWith("https://calendly.com/")) {
      toast({
        title: "Invalid Calendly Link",
        description: "Please enter a valid Calendly link (https://calendly.com/...)",
        variant: "destructive",
      });
      return;
    }

    // Validate Google Calendar link format if provided
    const googleLink = googleCalendarLink.trim();
    if (googleLink && !googleLink.startsWith("https://calendar.google.com/calendar/appointments/") && !googleLink.startsWith("https://calendar.app.google/")) {
      toast({
        title: "Invalid Google Calendar Link",
        description: "Please enter a valid Google Calendar link (https://calendar.app.google/... or https://calendar.google.com/calendar/appointments/...)",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ 
          default_calendly_link: calendlyLink.trim() || null,
          default_google_calendar_link: googleCalendarLink.trim() || null,
          skool_profile: skoolProfile.trim()
        })
        .eq("id", user?.id);

      if (error) throw error;

      toast({
        title: "Profile Updated",
        description: "Your profile links have been saved successfully.",
      });
    } catch (error) {
      console.error("Error saving profile links:", error);
      toast({
        title: "Error",
        description: "Failed to save profile links. Please try again.",
        variant: "destructive",
      });
      setIsSaving(false);
      return;
    }
    setIsSaving(false);
    navigate("/dashboard");
  };

  return (
    <div className="fixed inset-0 bg-background flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-4xl">
        <CardHeader>
          <CardTitle>Welcome to SheSells Practice Portal!</CardTitle>
          <CardDescription>Watch this quick intro to learn how to use the portal</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="aspect-video w-full rounded-lg overflow-hidden">
            <iframe
              src="https://www.loom.com/embed/356f3bf24bd3446c99d7e53e22b127a4?hide_owner=true&hide_share=true&hide_title=true&hideEmbedTopBar=true"
              className="w-full h-full"
              allowFullScreen
              allow="autoplay"
            />
          </div>
          
          {/* Fallback button for testing if postMessage doesn't work */}
          {!videoEnded && (
            <div className="text-center">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setVideoEnded(true)}
                className="text-xs"
              >
                I've finished watching
              </Button>
            </div>
          )}
          
          {videoEnded && (
            <div className="flex justify-center">
              <Button onClick={handleGetStarted}>
                Get Started
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Complete Your Profile</DialogTitle>
            <DialogDescription>
              Add your Skool profile and at least one scheduling link to get started.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="skool">Skool Profile Link <span className="text-destructive">*</span></Label>
              <Input
                id="skool"
                placeholder="https://www.skool.com/your-profile"
                value={skoolProfile}
                onChange={(e) => setSkoolProfile(e.target.value)}
                required
              />
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-base font-medium">Scheduling Link <span className="text-destructive">*</span></Label>
                <p className="text-sm text-muted-foreground">
                  Provide at least one scheduling link (Calendly or Google Calendar)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="calendly">Calendly Link</Label>
                <Input
                  id="calendly"
                  placeholder="https://calendly.com/your-link"
                  value={calendlyLink}
                  onChange={(e) => setCalendlyLink(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="google_calendar">Google Calendar Appointment Link</Label>
                <Input
                  id="google_calendar"
                  placeholder="https://calendar.google.com/calendar/appointments/..."
                  value={googleCalendarLink}
                  onChange={(e) => setGoogleCalendarLink(e.target.value)}
                />
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open("https://calendly.com/signup", "_blank")}
                className="flex-1 text-xs"
              >
                Create Calendly Account
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open("https://calendar.google.com", "_blank")}
                className="flex-1 text-xs"
              >
                Create Google Appointments
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button 
              onClick={handleSaveAndContinue} 
              disabled={isSaving || !skoolProfile.trim() || !hasAtLeastOneSchedulingLink}
              className="w-full"
            >
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default IntroVideo;