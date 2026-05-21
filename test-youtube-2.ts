import yts from 'youtube-search-api';

async function test() {
    try {
        const result = await yts.GetListByKeyword("you belong with me", false, 8, [{type: 'video'}]);
        console.log(result.items.map((v: any) => v.title));
    } catch (e) {
        console.error("Error:", e);
    }
}
test();
