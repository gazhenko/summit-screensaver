#pragma once

#import <Foundation/Foundation.h>
#import <IOKit/IOKitLib.h>
#import <mach/mach.h>
#include "../feed.hpp"

namespace summit {
class Monitor {
    natural_t previous[CPU_STATE_MAX]{};
    bool primed = false;

    int cpu() {
        host_cpu_load_info_data_t ticks{};
        mach_msg_type_number_t count = HOST_CPU_LOAD_INFO_COUNT;
        auto host = mach_host_self();
        auto result = host_statistics(host, HOST_CPU_LOAD_INFO,
                                      reinterpret_cast<host_info_t>(&ticks), &count);
        mach_port_deallocate(mach_task_self(), host);
        if (result != KERN_SUCCESS) return -1;
        uint64_t busy = 0, total = 0;
        for (int i = 0; i < CPU_STATE_MAX; ++i) {
            // Subtract as unsigned 32-bit values to allow the tick counter to wrap.
            natural_t delta = ticks.cpu_ticks[i] - previous[i];
            previous[i] = ticks.cpu_ticks[i];
            total += delta;
            if (i != CPU_STATE_IDLE) busy += delta;
        }
        const auto usage = primed ? percent(busy, total) : -1;
        primed = true;
        return usage;
    }

    static int memory() {
        vm_statistics64_data_t vm{};
        mach_msg_type_number_t count = HOST_VM_INFO64_COUNT;
        auto host = mach_host_self();
        auto result = host_statistics64(host, HOST_VM_INFO64,
                                        reinterpret_cast<host_info64_t>(&vm), &count);
        mach_port_deallocate(mach_task_self(), host);
        if (result != KERN_SUCCESS) return -1;
        const double pages = double(vm.active_count) + vm.wire_count + vm.compressor_page_count;
        return percent(pages * vm_kernel_page_size, NSProcessInfo.processInfo.physicalMemory);
    }

    static int gpu() {
        int maximum = -1;
        io_iterator_t devices = 0;
        if (IOServiceGetMatchingServices(kIOMainPortDefault, IOServiceMatching("IOAccelerator"),
                                         &devices) != KERN_SUCCESS) return maximum;
        while (io_object_t device = IOIteratorNext(devices)) {
            id stats = CFBridgingRelease(IORegistryEntryCreateCFProperty(
                device, CFSTR("PerformanceStatistics"), kCFAllocatorDefault, 0));
            if ([stats isKindOfClass:NSDictionary.class]) {
                id value = stats[@"Device Utilization %"];
                if ([value isKindOfClass:NSNumber.class])
                    maximum = std::max(maximum, percent([value doubleValue], 100));
            }
            IOObjectRelease(device);
        }
        IOObjectRelease(devices);
        return maximum;
    }

public:
    Metrics read() { return {cpu(), memory(), gpu()}; }
};
} // namespace summit
