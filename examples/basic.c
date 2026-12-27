#include "runmask.h"
#include <assert.h>
#include <stdio.h>

int main(void) {
    uint8_t mask[] = {1, 0, 0, 1, 1, 0};
    uint32_t runs[7], stats[2];
    uint8_t pixels[6];
    int32_t n = rm_encode(mask, 6, 2, 3, runs, 7);
    assert(n == 5 && runs[0] == 0 && runs[4] == 2);
    assert(rm_area(runs, n, 2, 3) == 3);
    assert(rm_decode(runs, n, 2, 3, pixels, 6) == 1);
    for (size_t i = 0; i < 6; i++) assert(mask[i] == pixels[i]);
    assert(rm_overlap(runs, n, runs, n, 2, 3, stats, 2) == 1);
    assert(stats[0] == 3 && stats[1] == 3);
    puts("Runmask C ABI passed");
    return 0;
}
