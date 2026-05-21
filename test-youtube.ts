import YouTube from 'youtube-sr';

async function test() {
    try {
        const result = await YouTube.search("you belong with me", { limit: 8, type: 'video' });
        console.log(result.map(v => v.title));
    } catch (e) {
        console.error("Error with type video:", e);
        try {
            const result2 = await YouTube.search("you belong with me", { limit: 8 });
            console.log("Success without type:", result2.map(v => v.title));
        } catch (e2) {
            console.error("Error without type:", e2);
        }
    }
}
test();
