import type { Category, Lang, Slot, Tone } from './types'
const ar = {
  brand: 'دولاب', skip: 'تخطَّ الافتتاح', opening: 'الدولاب يُفتح', hintDrag: 'اسحب لتقلّب القطع، واضغط على القطعة لتخرجها',
  filter: 'تصفية', grid: 'عرض الشبكة', rail: 'العودة للدولاب', favourites: 'المفضلة', bag: 'السلة', outfit: 'نسّق إطلالة', addPiece: 'أضف قطعة',
  other: 'English', view: 'أخرج القطعة', close: 'إغلاق', back: 'أعدها للدولاب', next: 'القطعة التالية', prev: 'القطعة السابقة',
  colour: 'اللون', size: 'المقاس', pickSize: 'اختر المقاس أولًا', add: 'أضف للسلة', added: 'أُضيفت للسلة', zoom: 'كبّر القماش', zoomHint: 'حرّك فوق القطعة لترى النسيج',
  fav: 'أضف للمفضلة', unfav: 'أزل من المفضلة', wear: 'أضفها للإطلالة', wearing: 'أُضيفت للإطلالة',
  search: 'ابحث', searchHint: 'مثال: معطف أسود تحت 2500', type: 'النوع', price: 'السعر الأعلى', any: 'بلا حد', clear: 'امسح التصفية', show: 'اعرض القطع',
  none: 'لا توجد قطعة بهذه المواصفات. جرّب لونًا أو نوعًا آخر.', noFavs: 'لم تختر مفضلات بعد. اضغط على القلب بجانب أي قطعة.', emptyBag: 'السلة فارغة. أخرج قطعة من الدولاب وأضفها.',
  remove: 'احذف', total: 'المجموع', order: 'انسخ الطلب', ordered: 'نُسخ الطلب، ألصقه في رسالة للمتجر', copyFail: 'تعذّر النسخ. اسمح بالوصول للحافظة ثم أعد المحاولة.', orderNote: 'الدفع الإلكتروني غير مفعّل بعد. انسخ ملخص الطلب وأرسله للمتجر.',
  oneSize: 'مقاس واحد', outfitTitle: 'نسّق إطلالتك', outfitHint: 'اسحب القطع لترتيبها كما تحب', addLook: 'أضف الإطلالة للسلة', shuffle: 'اقترح إطلالة', empty: 'بدون', saveLook: 'احفظ الإطلالة', saved: 'حُفظت الإطلالة', looks: 'إطلالاتك المحفوظة', lookAdded: 'أُضيفت الإطلالة للسلة بمقاس متوسط، ويمكنك تغييره من السلة',
  upTitle: 'علّق قطعة جديدة', upDrop: 'اسحب صورة القطعة هنا أو اخترها', upSpec: 'PNG أو WebP بخلفية شفافة، حتى 15 ميجابايت', upName: 'اسم القطعة', upPrice: 'السعر بالريال', upType: 'النوع', upSizes: 'المقاسات، بينها فاصلة', upHang: 'علّقها في الدولاب', upDone: 'القطعة معلّقة الآن في الدولاب', upDelete: 'احذف القطعة من الدولاب', upReplace: 'غيّر الصورة',
  upLocal: 'تُحفظ القطعة في هذا المتصفح فقط.',
  errType: 'هذا الملف ليس PNG أو WebP. حوّل الصورة ثم أعد المحاولة.', errBig: 'الصورة أكبر من 15 ميجابايت. صغّرها ثم أعد المحاولة.', errAlpha: 'خلفية الصورة ليست شفافة. أزل الخلفية واحفظها PNG أو WebP.', errRead: 'تعذّرت قراءة الصورة. جرّب ملفًا آخر.', errSave: 'لم يسمح المتصفح بحفظ القطعة. ستبقى معلّقة حتى تغلق الصفحة.',
  credits: 'مصادر الصور', gridTitle: 'كل القطع', pieces: 'قطعة', qty: 'الكمية', loading: 'نجهّز القطع',
}
const en: typeof ar = {
  brand: 'Dolab', skip: 'Skip the opening', opening: 'The wardrobe is opening', hintDrag: 'Drag to flick through, tap a piece to take it out',
  filter: 'Filter', grid: 'Grid view', rail: 'Back to the wardrobe', favourites: 'Favourites', bag: 'Bag', outfit: 'Build an outfit', addPiece: 'Add a piece',
  other: 'العربية', view: 'Take it out', close: 'Close', back: 'Hang it back', next: 'Next piece', prev: 'Previous piece',
  colour: 'Colour', size: 'Size', pickSize: 'Choose a size first', add: 'Add to bag', added: 'Added to bag', zoom: 'Zoom into the fabric', zoomHint: 'Move over the piece to see the weave',
  fav: 'Add to favourites', unfav: 'Remove from favourites', wear: 'Add to outfit', wearing: 'Added to outfit',
  search: 'Search', searchHint: 'Try: black coat under 2500', type: 'Type', price: 'Highest price', any: 'No limit', clear: 'Clear filters', show: 'Show pieces',
  none: 'Nothing matches that. Try another colour or type.', noFavs: 'No favourites yet. Tap the heart beside any piece.', emptyBag: 'Your bag is empty. Take a piece out and add it.',
  remove: 'Remove', total: 'Total', order: 'Copy order', ordered: 'Order copied. Paste it in a message to the shop', copyFail: 'Copying was blocked. Allow clipboard access and try again.', orderNote: 'Online payment is not switched on yet. Copy the order summary and send it to the shop.',
  oneSize: 'One size', outfitTitle: 'Build your outfit', outfitHint: 'Drag the pieces to arrange them', addLook: 'Add outfit to bag', shuffle: 'Suggest an outfit', empty: 'None', saveLook: 'Save outfit', saved: 'Outfit saved', looks: 'Your saved outfits', lookAdded: 'Outfit added in a middle size. You can change sizes in the bag',
  upTitle: 'Hang a new piece', upDrop: 'Drop a photo here or choose one', upSpec: 'PNG or WebP with a transparent background, up to 15 MB', upName: 'Name of the piece', upPrice: 'Price in riyals', upType: 'Type', upSizes: 'Sizes, separated by commas', upHang: 'Hang it in the wardrobe', upDone: 'Your piece is on the rail', upDelete: 'Delete this piece', upReplace: 'Change photo',
  upLocal: 'The piece is saved in this browser only.',
  errType: 'That file is not a PNG or WebP. Convert it and try again.', errBig: 'The photo is over 15 MB. Make it smaller and try again.', errAlpha: 'The background is not transparent. Remove it and save as PNG or WebP.', errRead: 'The photo could not be read. Try another file.', errSave: 'The browser would not save the piece. It stays on the rail until you close the page.',
  credits: 'Photo credits', gridTitle: 'Every piece', pieces: 'pieces', qty: 'Quantity', loading: 'Getting the pieces ready',
}
export const T: Record<Lang, typeof ar> = { ar, en }
export const CATEGORY: Record<Category, Record<Lang, string>> = {
  coats: { ar: 'معاطف', en: 'Coats' }, jackets: { ar: 'جاكيتات', en: 'Jackets' }, dresses: { ar: 'فساتين', en: 'Dresses' }, tops: { ar: 'توبات', en: 'Tops' },
  bottoms: { ar: 'بناطيل وتنانير', en: 'Trousers and skirts' }, shoes: { ar: 'أحذية', en: 'Shoes' }, accessories: { ar: 'إكسسوارات', en: 'Accessories' },
}
export const TONE: Record<Tone, Record<Lang, string>> = {
  lime: { ar: 'أصفر ليموني', en: 'Lime' }, aubergine: { ar: 'باذنجاني', en: 'Aubergine' }, coral: { ar: 'أحمر مرجاني', en: 'Coral red' }, chrome: { ar: 'فضي', en: 'Silver grey' },
  ivory: { ar: 'عاجي', en: 'Ivory' }, black: { ar: 'أسود', en: 'Black' }, blue: { ar: 'أزرق', en: 'Blue' }, green: { ar: 'أخضر', en: 'Green' }, brown: { ar: 'بني', en: 'Brown' },
}
export const SLOT: Record<Slot, Record<Lang, string>> = {
  outer: { ar: 'الطبقة الخارجية', en: 'Outer layer' }, dress: { ar: 'فستان أو طقم', en: 'Dress or suit' }, top: { ar: 'توب', en: 'Top' },
  bottom: { ar: 'بنطال أو تنورة', en: 'Trousers or skirt' }, shoes: { ar: 'حذاء', en: 'Shoes' }, extra: { ar: 'إكسسوار', en: 'Accessory' },
}
