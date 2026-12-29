# Letter tree

A seed grows into a tree made of words. Letters hang from it. Open one, watch it being written, then let its words fly up and build a photo. When you put it back, the words fall and blossom on the tree. The more letters are opened, the fuller the tree and its song become.

Scroll with the mouse, or pinch with two fingers, to come closer. Drag to move around.

## Run it

    npm install
    npm run dev

Letters that were opened are remembered on the device. Add `?reset` to the address to seal them again.

## Make it yours

Edit `src/letters.js`. It holds the name, the words the tree is made of, and the letters. Each letter can have a photo, a caption, a voice note and an `opensOn` date.

Put photos in `public/photos` and voice notes in `public/voice`. The ones there now are placeholders.

## Put it online

Push the folder to GitHub and import it in Vercel. The defaults work (build `npm run build`, output `dist`). Anyone who has the link can open it, and a letter locked by date can still be read by someone who looks through the site's code.

The animations always play, also on computers that ask websites for less motion. Add `?calm` to the address to skip them.
