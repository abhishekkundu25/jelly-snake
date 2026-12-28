// How much energy the graphics chip of this Mac has used since the start, in millijoule: one line for each line that comes in.
// It counts for the whole machine. Milliseconds alone say little, since the chip gets slower when it has less to do.
#include <CoreFoundation/CoreFoundation.h>
#include <stdio.h>
#include <string.h>

extern CFMutableDictionaryRef IOReportCopyChannelsInGroup(CFStringRef, CFStringRef, uint64_t, uint64_t, uint64_t);
extern void *IOReportCreateSubscription(void *, CFMutableDictionaryRef, CFMutableDictionaryRef *, uint64_t, CFTypeRef);
extern CFDictionaryRef IOReportCreateSamples(void *, CFMutableDictionaryRef, CFTypeRef);
extern CFDictionaryRef IOReportCreateSamplesDelta(CFDictionaryRef, CFDictionaryRef, CFTypeRef);
extern int64_t IOReportSimpleGetIntegerValue(CFDictionaryRef, int32_t);
extern CFStringRef IOReportChannelGetChannelName(CFDictionaryRef);
extern CFStringRef IOReportChannelGetUnitLabel(CFDictionaryRef);

int main(void) {
  CFMutableDictionaryRef wanted = IOReportCopyChannelsInGroup(CFSTR("Energy Model"), NULL, 0, 0, 0), channels = NULL;
  void *subscription = wanted ? IOReportCreateSubscription(NULL, wanted, &channels, 0, NULL) : NULL;
  if (!subscription) return 1;
  CFDictionaryRef first = IOReportCreateSamples(subscription, channels, NULL);
  char line[64];
  while (fgets(line, sizeof line, stdin)) {
    CFDictionaryRef now = IOReportCreateSamples(subscription, channels, NULL), change = IOReportCreateSamplesDelta(first, now, NULL);
    CFArrayRef list = CFDictionaryGetValue(change, CFSTR("IOReportChannels"));
    for (CFIndex i = 0; i < CFArrayGetCount(list); i++) {
      CFDictionaryRef channel = CFArrayGetValueAtIndex(list, i);
      CFStringRef name = IOReportChannelGetChannelName(channel), unit = IOReportChannelGetUnitLabel(channel);
      if (!name || CFStringCompare(name, CFSTR("GPU Energy"), 0) != kCFCompareEqualTo) continue;
      double by = unit && CFStringFind(unit, CFSTR("nJ"), 0).length ? 1e-6 : unit && CFStringFind(unit, CFSTR("uJ"), 0).length ? 1e-3 : 1;
      printf("%.3f\n", IOReportSimpleGetIntegerValue(channel, 0) * by);
    }
    fflush(stdout);
    CFRelease(change), CFRelease(now);
  }
}
