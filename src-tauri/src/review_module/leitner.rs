pub const BOX_INTERVALS_DAYS: [i64; 5] = [1, 3, 7, 15, 30];

pub fn next_review_at_for_level(level: i64, now: i64) -> i64 {
    let index = (level.clamp(1, 5) - 1) as usize;
    now + BOX_INTERVALS_DAYS[index] * 86_400
}

pub fn apply_review_result(current_level: i64, remembered: bool, now: i64) -> (i64, i64) {
    let next_level = if remembered {
        (current_level + 1).min(5)
    } else {
        1
    };
    let next_review_at = next_review_at_for_level(next_level, now);
    (next_level, next_review_at)
}

