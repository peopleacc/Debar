import YouTube from 'youtube-sr';

async function test() {
    try {
        const result = await YouTube.search("you belong with me lyrics", { limit: 8, type: 'video' });
        console.log("type: video ->", result.length);
    } catch (e) {
        console.error("Error with type video:", e);
    }
    
    try {
        const result2 = await YouTube.search("you belong with me lyrics", { limit: 8 });
        console.log("no type ->", result2.length);
    } catch (e2) {
        console.error("Error without type:", e2);
    }
}
test();
