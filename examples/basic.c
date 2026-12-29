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
    uint8_t text[49];
    uint32_t copy[7], rect[4];
    int32_t bytes = rm_compress(runs, n, 2, 3, text, sizeof(text));
    assert(bytes == 5 && text[3] == 'O');
    assert(rm_expand(text, bytes, 2, 3, copy, 7) == n);
    assert(rm_bounds(copy, n, 2, 3, rect, 4) == 1);
    assert(rect[0] == 0 && rect[1] == 0 && rect[2] == 2 && rect[3] == 2);
    puts("Runmask C ABI passed");
    uint32_t merged[7];
    assert(rm_combine(runs,n,copy,n,2,3,0,merged,7)==n);
    uint32_t clipped[5];
    assert(rm_crop(runs,n,2,3,2,0,1,2,clipped,5)==1 && clipped[0]==2);
    uint32_t pasted[12];
    int32_t padded=rm_paste(runs,n,2,3,1,1,4,5,pasted,12);
    assert(padded>0 && rm_area(pasted,padded,4,5)==3);
    uint32_t local[]={0,4,0,4}, shapes[]={2,2,0,0,2, 2,2,1,1,2}, scores[2];
    assert(rm_offset_batch(local,4,shapes,10,3,3,scores,2)==1);
    assert(scores[0]==1 && scores[1]==7);
    return 0;
}
