/**
 * 회차 · 정답 단어.
 * ANCHOR.date 가 #1(첫 회차)이고, 하루 지날 때마다 회차가 +1 되면서 ANSWERS 를
 * 앞에서 뒤로 순서대로 진행한다. 목록 끝(365일)에 도달하면 다시 처음으로 순환한다.
 */

export const ANCHOR = { date: '2026-07-30', round: 1 } as const

/**
 * 1년치 정답 목록 — index 0 이 #1(첫날), 뒤로 갈수록 다음 날 회차.
 * **앞의 6개(#1~#6)는 이미 플레이된 회차라 절대 순서를 바꾸지 않는다.**
 * SketchCLIP의 open-vocabulary 텍스트 인코더에 넣을 영어 라벨도 함께 둔다.
 */
const ANSWERS = [
  // ── #1~#6 · 이미 플레이된 회차 (고정) ──────────────────────
  { word: '로켓', visionLabel: 'rocket', category: '탈것' },
  { word: '상어', visionLabel: 'shark', category: '동물' },
  { word: '케이크', visionLabel: 'cake', category: '음식' },
  { word: '가위', visionLabel: 'scissors', category: '도구' },
  { word: '문어', visionLabel: 'octopus', category: '동물' },
  { word: '헬리콥터', visionLabel: 'helicopter', category: '탈것' },

  // ── 동물 ─────────────────────────────────────────────────
  { word: '고래', visionLabel: 'whale', category: '동물' },
  { word: '돌고래', visionLabel: 'dolphin', category: '동물' },
  { word: '해마', visionLabel: 'seahorse', category: '동물' },
  { word: '불가사리', visionLabel: 'starfish', category: '동물' },
  { word: '게', visionLabel: 'crab', category: '동물' },
  { word: '새우', visionLabel: 'shrimp', category: '동물' },
  { word: '오징어', visionLabel: 'squid', category: '동물' },
  { word: '가오리', visionLabel: 'stingray', category: '동물' },
  { word: '복어', visionLabel: 'pufferfish', category: '동물' },
  { word: '거북이', visionLabel: 'turtle', category: '동물' },
  { word: '개구리', visionLabel: 'frog', category: '동물' },
  { word: '카멜레온', visionLabel: 'chameleon', category: '동물' },
  { word: '악어', visionLabel: 'crocodile', category: '동물' },
  { word: '뱀', visionLabel: 'snake', category: '동물' },
  { word: '달팽이', visionLabel: 'snail', category: '동물' },
  { word: '나비', visionLabel: 'butterfly', category: '동물' },
  { word: '잠자리', visionLabel: 'dragonfly', category: '동물' },
  { word: '무당벌레', visionLabel: 'ladybug', category: '동물' },
  { word: '사마귀', visionLabel: 'praying mantis', category: '동물' },
  { word: '개미', visionLabel: 'ant', category: '동물' },
  { word: '벌', visionLabel: 'bee', category: '동물' },
  { word: '거미', visionLabel: 'spider', category: '동물' },
  { word: '전갈', visionLabel: 'scorpion', category: '동물' },
  { word: '사슴벌레', visionLabel: 'stag beetle', category: '동물' },
  { word: '매미', visionLabel: 'cicada', category: '동물' },
  { word: '박쥐', visionLabel: 'bat', category: '동물' },
  { word: '올빼미', visionLabel: 'owl', category: '동물' },
  { word: '펭귄', visionLabel: 'penguin', category: '동물' },
  { word: '플라밍고', visionLabel: 'flamingo', category: '동물' },
  { word: '공작', visionLabel: 'peacock', category: '동물' },
  { word: '백조', visionLabel: 'swan', category: '동물' },
  { word: '오리', visionLabel: 'duck', category: '동물' },
  { word: '닭', visionLabel: 'chicken', category: '동물' },
  { word: '병아리', visionLabel: 'chick', category: '동물' },
  { word: '앵무새', visionLabel: 'parrot', category: '동물' },
  { word: '딱따구리', visionLabel: 'woodpecker', category: '동물' },
  { word: '타조', visionLabel: 'ostrich', category: '동물' },
  { word: '코끼리', visionLabel: 'elephant', category: '동물' },
  { word: '기린', visionLabel: 'giraffe', category: '동물' },
  { word: '얼룩말', visionLabel: 'zebra', category: '동물' },
  { word: '코뿔소', visionLabel: 'rhinoceros', category: '동물' },
  { word: '하마', visionLabel: 'hippopotamus', category: '동물' },
  { word: '캥거루', visionLabel: 'kangaroo', category: '동물' },
  { word: '코알라', visionLabel: 'koala', category: '동물' },
  { word: '판다', visionLabel: 'panda', category: '동물' },
  { word: '너구리', visionLabel: 'raccoon', category: '동물' },
  { word: '다람쥐', visionLabel: 'squirrel', category: '동물' },
  { word: '고슴도치', visionLabel: 'hedgehog', category: '동물' },
  { word: '두더지', visionLabel: 'mole', category: '동물' },
  { word: '여우', visionLabel: 'fox', category: '동물' },
  { word: '늑대', visionLabel: 'wolf', category: '동물' },
  { word: '사자', visionLabel: 'lion', category: '동물' },
  { word: '호랑이', visionLabel: 'tiger', category: '동물' },
  { word: '표범', visionLabel: 'leopard', category: '동물' },
  { word: '곰', visionLabel: 'bear', category: '동물' },
  { word: '낙타', visionLabel: 'camel', category: '동물' },
  { word: '알파카', visionLabel: 'alpaca', category: '동물' },
  { word: '양', visionLabel: 'sheep', category: '동물' },
  { word: '염소', visionLabel: 'goat', category: '동물' },
  { word: '돼지', visionLabel: 'pig', category: '동물' },
  { word: '소', visionLabel: 'cow', category: '동물' },
  { word: '말', visionLabel: 'horse', category: '동물' },
  { word: '토끼', visionLabel: 'rabbit', category: '동물' },
  { word: '사슴', visionLabel: 'deer', category: '동물' },
  { word: '순록', visionLabel: 'reindeer', category: '동물' },
  { word: '수달', visionLabel: 'otter', category: '동물' },
  { word: '비버', visionLabel: 'beaver', category: '동물' },
  { word: '나무늘보', visionLabel: 'sloth', category: '동물' },
  { word: '원숭이', visionLabel: 'monkey', category: '동물' },
  { word: '고릴라', visionLabel: 'gorilla', category: '동물' },
  { word: '미어캣', visionLabel: 'meerkat', category: '동물' },
  { word: '해파리', visionLabel: 'jellyfish', category: '동물' },
  { word: '소라', visionLabel: 'conch shell', category: '동물' },
  { word: '조개', visionLabel: 'clam', category: '동물' },
  { word: '성게', visionLabel: 'sea urchin', category: '동물' },
  { word: '지렁이', visionLabel: 'earthworm', category: '동물' },
  { word: '올챙이', visionLabel: 'tadpole', category: '동물' },
  { word: '도마뱀', visionLabel: 'lizard', category: '동물' },

  // ── 음식 ─────────────────────────────────────────────────
  { word: '도넛', visionLabel: 'donut', category: '음식' },
  { word: '프레첼', visionLabel: 'pretzel', category: '음식' },
  { word: '컵케이크', visionLabel: 'cupcake', category: '음식' },
  { word: '아이스크림', visionLabel: 'ice cream cone', category: '음식' },
  { word: '팝콘', visionLabel: 'popcorn', category: '음식' },
  { word: '핫도그', visionLabel: 'hot dog', category: '음식' },
  { word: '햄버거', visionLabel: 'hamburger', category: '음식' },
  { word: '피자', visionLabel: 'pizza', category: '음식' },
  { word: '샌드위치', visionLabel: 'sandwich', category: '음식' },
  { word: '김밥', visionLabel: 'gimbap roll', category: '음식' },
  { word: '초밥', visionLabel: 'sushi', category: '음식' },
  { word: '라면', visionLabel: 'ramen bowl', category: '음식' },
  { word: '만두', visionLabel: 'dumpling', category: '음식' },
  { word: '붕어빵', visionLabel: 'fish shaped pastry', category: '음식' },
  { word: '호떡', visionLabel: 'stuffed pancake', category: '음식' },
  { word: '송편', visionLabel: 'rice cake', category: '음식' },
  { word: '떡볶이', visionLabel: 'rice cakes in sauce', category: '음식' },
  { word: '국수', visionLabel: 'noodles', category: '음식' },
  { word: '계란프라이', visionLabel: 'fried egg', category: '음식' },
  { word: '토스트', visionLabel: 'toast', category: '음식' },
  { word: '바나나', visionLabel: 'banana', category: '음식' },
  { word: '파인애플', visionLabel: 'pineapple', category: '음식' },
  { word: '수박', visionLabel: 'watermelon', category: '음식' },
  { word: '딸기', visionLabel: 'strawberry', category: '음식' },
  { word: '포도', visionLabel: 'grapes', category: '음식' },
  { word: '체리', visionLabel: 'cherry', category: '음식' },
  { word: '레몬', visionLabel: 'lemon', category: '음식' },
  { word: '아보카도', visionLabel: 'avocado', category: '음식' },
  { word: '코코넛', visionLabel: 'coconut', category: '음식' },
  { word: '석류', visionLabel: 'pomegranate', category: '음식' },
  { word: '당근', visionLabel: 'carrot', category: '음식' },
  { word: '브로콜리', visionLabel: 'broccoli', category: '음식' },
  { word: '옥수수', visionLabel: 'corn', category: '음식' },
  { word: '고추', visionLabel: 'chili pepper', category: '음식' },
  { word: '마늘', visionLabel: 'garlic', category: '음식' },
  { word: '양파', visionLabel: 'onion', category: '음식' },
  { word: '가지', visionLabel: 'eggplant', category: '음식' },
  { word: '호박', visionLabel: 'pumpkin', category: '음식' },
  { word: '버섯', visionLabel: 'mushroom', category: '음식' },
  { word: '감자', visionLabel: 'potato', category: '음식' },
  { word: '쿠키', visionLabel: 'cookie', category: '음식' },
  { word: '롤리팝', visionLabel: 'lollipop', category: '음식' },
  { word: '마카롱', visionLabel: 'macaron', category: '음식' },
  { word: '와플', visionLabel: 'waffle', category: '음식' },
  { word: '크로와상', visionLabel: 'croissant', category: '음식' },

  // ── 탈것 ─────────────────────────────────────────────────
  { word: '비행기', visionLabel: 'airplane', category: '탈것' },
  { word: '열기구', visionLabel: 'hot air balloon', category: '탈것' },
  { word: '잠수함', visionLabel: 'submarine', category: '탈것' },
  { word: '요트', visionLabel: 'sailboat', category: '탈것' },
  { word: '카누', visionLabel: 'canoe', category: '탈것' },
  { word: '기차', visionLabel: 'train', category: '탈것' },
  { word: '트램', visionLabel: 'tram', category: '탈것' },
  { word: '버스', visionLabel: 'bus', category: '탈것' },
  { word: '트럭', visionLabel: 'truck', category: '탈것' },
  { word: '오토바이', visionLabel: 'motorcycle', category: '탈것' },
  { word: '자전거', visionLabel: 'bicycle', category: '탈것' },
  { word: '킥보드', visionLabel: 'kick scooter', category: '탈것' },
  { word: '스케이트보드', visionLabel: 'skateboard', category: '탈것' },
  { word: '유모차', visionLabel: 'stroller', category: '탈것' },
  { word: '지게차', visionLabel: 'forklift', category: '탈것' },
  { word: '굴착기', visionLabel: 'excavator', category: '탈것' },
  { word: '소방차', visionLabel: 'fire truck', category: '탈것' },
  { word: '구급차', visionLabel: 'ambulance', category: '탈것' },
  { word: '경찰차', visionLabel: 'police car', category: '탈것' },
  { word: '택시', visionLabel: 'taxi', category: '탈것' },
  { word: '우주선', visionLabel: 'spaceship', category: '탈것' },
  { word: '비행선', visionLabel: 'airship', category: '탈것' },
  { word: '뗏목', visionLabel: 'raft', category: '탈것' },
  { word: '썰매', visionLabel: 'sled', category: '탈것' },
  { word: '케이블카', visionLabel: 'cable car', category: '탈것' },

  // ── 도구 ─────────────────────────────────────────────────
  { word: '망치', visionLabel: 'hammer', category: '도구' },
  { word: '렌치', visionLabel: 'wrench', category: '도구' },
  { word: '드라이버', visionLabel: 'screwdriver', category: '도구' },
  { word: '톱', visionLabel: 'saw', category: '도구' },
  { word: '삽', visionLabel: 'shovel', category: '도구' },
  { word: '갈퀴', visionLabel: 'rake', category: '도구' },
  { word: '도끼', visionLabel: 'axe', category: '도구' },
  { word: '낫', visionLabel: 'sickle', category: '도구' },
  { word: '바늘', visionLabel: 'sewing needle', category: '도구' },
  { word: '실패', visionLabel: 'spool of thread', category: '도구' },
  { word: '나침반', visionLabel: 'compass', category: '도구' },
  { word: '망원경', visionLabel: 'telescope', category: '도구' },
  { word: '현미경', visionLabel: 'microscope', category: '도구' },
  { word: '돋보기', visionLabel: 'magnifying glass', category: '도구' },
  { word: '저울', visionLabel: 'weighing scale', category: '도구' },
  { word: '온도계', visionLabel: 'thermometer', category: '도구' },
  { word: '주사기', visionLabel: 'syringe', category: '도구' },
  { word: '청진기', visionLabel: 'stethoscope', category: '도구' },
  { word: '자물쇠', visionLabel: 'padlock', category: '도구' },
  { word: '열쇠', visionLabel: 'key', category: '도구' },
  { word: '사다리', visionLabel: 'ladder', category: '도구' },
  { word: '손전등', visionLabel: 'flashlight', category: '도구' },
  { word: '양동이', visionLabel: 'bucket', category: '도구' },
  { word: '물뿌리개', visionLabel: 'watering can', category: '도구' },
  { word: '붓', visionLabel: 'paintbrush', category: '도구' },
  { word: '팔레트', visionLabel: 'paint palette', category: '도구' },
  { word: '연필', visionLabel: 'pencil', category: '도구' },
  { word: '지우개', visionLabel: 'eraser', category: '도구' },
  { word: '클립', visionLabel: 'paper clip', category: '도구' },
  { word: '압정', visionLabel: 'push pin', category: '도구' },
  { word: '계산기', visionLabel: 'calculator', category: '도구' },
  { word: '각도기', visionLabel: 'protractor', category: '도구' },
  { word: '컴퍼스', visionLabel: 'drawing compass', category: '도구' },
  { word: '줄자', visionLabel: 'tape measure', category: '도구' },
  { word: '국자', visionLabel: 'ladle', category: '도구' },

  // ── 물건 ─────────────────────────────────────────────────
  { word: '우산', visionLabel: 'umbrella', category: '물건' },
  { word: '안경', visionLabel: 'eyeglasses', category: '물건' },
  { word: '시계', visionLabel: 'wall clock', category: '물건' },
  { word: '알람시계', visionLabel: 'alarm clock', category: '물건' },
  { word: '모래시계', visionLabel: 'hourglass', category: '물건' },
  { word: '초', visionLabel: 'candle', category: '물건' },
  { word: '촛대', visionLabel: 'candlestick', category: '물건' },
  { word: '램프', visionLabel: 'lamp', category: '물건' },
  { word: '전구', visionLabel: 'light bulb', category: '물건' },
  { word: '배터리', visionLabel: 'battery', category: '물건' },
  { word: '열쇠고리', visionLabel: 'keychain', category: '물건' },
  { word: '지갑', visionLabel: 'wallet', category: '물건' },
  { word: '가방', visionLabel: 'handbag', category: '물건' },
  { word: '배낭', visionLabel: 'backpack', category: '물건' },
  { word: '여행가방', visionLabel: 'suitcase', category: '물건' },
  { word: '우편함', visionLabel: 'mailbox', category: '물건' },
  { word: '편지', visionLabel: 'letter', category: '물건' },
  { word: '봉투', visionLabel: 'envelope', category: '물건' },
  { word: '우표', visionLabel: 'postage stamp', category: '물건' },
  { word: '엽서', visionLabel: 'postcard', category: '물건' },
  { word: '카메라', visionLabel: 'camera', category: '물건' },
  { word: '마이크', visionLabel: 'microphone', category: '물건' },
  { word: '헤드폰', visionLabel: 'headphones', category: '물건' },
  { word: '스피커', visionLabel: 'loudspeaker', category: '물건' },
  { word: '라디오', visionLabel: 'radio', category: '물건' },
  { word: '텔레비전', visionLabel: 'television', category: '물건' },
  { word: '전화기', visionLabel: 'telephone', category: '물건' },
  { word: '리모컨', visionLabel: 'remote control', category: '물건' },
  { word: '키보드', visionLabel: 'computer keyboard', category: '물건' },
  { word: '마우스', visionLabel: 'computer mouse', category: '물건' },
  { word: '컵', visionLabel: 'cup', category: '물건' },
  { word: '머그컵', visionLabel: 'mug', category: '물건' },
  { word: '찻주전자', visionLabel: 'teapot', category: '물건' },
  { word: '와인잔', visionLabel: 'wine glass', category: '물건' },
  { word: '물병', visionLabel: 'water bottle', category: '물건' },
  { word: '접시', visionLabel: 'plate', category: '물건' },
  { word: '포크', visionLabel: 'fork', category: '물건' },
  { word: '숟가락', visionLabel: 'spoon', category: '물건' },
  { word: '젓가락', visionLabel: 'chopsticks', category: '물건' },
  { word: '냄비', visionLabel: 'cooking pot', category: '물건' },
  { word: '프라이팬', visionLabel: 'frying pan', category: '물건' },
  { word: '도마', visionLabel: 'cutting board', category: '물건' },
  { word: '칼', visionLabel: 'kitchen knife', category: '물건' },
  { word: '소금통', visionLabel: 'salt shaker', category: '물건' },
  { word: '깔때기', visionLabel: 'funnel', category: '물건' },
  { word: '빗자루', visionLabel: 'broom', category: '물건' },
  { word: '쓰레받기', visionLabel: 'dustpan', category: '물건' },
  { word: '걸레', visionLabel: 'mop', category: '물건' },
  { word: '다리미', visionLabel: 'clothes iron', category: '물건' },
  { word: '세탁기', visionLabel: 'washing machine', category: '물건' },
  { word: '냉장고', visionLabel: 'refrigerator', category: '물건' },
  { word: '전자레인지', visionLabel: 'microwave oven', category: '물건' },
  { word: '토스터', visionLabel: 'toaster', category: '물건' },
  { word: '믹서기', visionLabel: 'blender', category: '물건' },
  { word: '선풍기', visionLabel: 'electric fan', category: '물건' },
  { word: '에어컨', visionLabel: 'air conditioner', category: '물건' },
  { word: '청소기', visionLabel: 'vacuum cleaner', category: '물건' },
  { word: '헤어드라이어', visionLabel: 'hair dryer', category: '물건' },
  { word: '빗', visionLabel: 'comb', category: '물건' },
  { word: '거울', visionLabel: 'mirror', category: '물건' },
  { word: '칫솔', visionLabel: 'toothbrush', category: '물건' },
  { word: '치약', visionLabel: 'toothpaste tube', category: '물건' },
  { word: '비누', visionLabel: 'bar of soap', category: '물건' },
  { word: '샴푸', visionLabel: 'shampoo bottle', category: '물건' },
  { word: '수건', visionLabel: 'towel', category: '물건' },
  { word: '두루마리휴지', visionLabel: 'toilet paper roll', category: '물건' },
  { word: '변기', visionLabel: 'toilet', category: '물건' },
  { word: '욕조', visionLabel: 'bathtub', category: '물건' },
  { word: '샤워기', visionLabel: 'shower head', category: '물건' },
  { word: '세면대', visionLabel: 'sink', category: '물건' },
  { word: '침대', visionLabel: 'bed', category: '물건' },
  { word: '소파', visionLabel: 'sofa', category: '물건' },
  { word: '의자', visionLabel: 'chair', category: '물건' },
  { word: '책상', visionLabel: 'desk', category: '물건' },
  { word: '책장', visionLabel: 'bookshelf', category: '물건' },
  { word: '옷장', visionLabel: 'wardrobe', category: '물건' },
  { word: '서랍장', visionLabel: 'chest of drawers', category: '물건' },
  { word: '방석', visionLabel: 'cushion', category: '물건' },
  { word: '커튼', visionLabel: 'curtain', category: '물건' },
  { word: '카펫', visionLabel: 'carpet', category: '물건' },
  { word: '액자', visionLabel: 'picture frame', category: '물건' },
  { word: '화분', visionLabel: 'flower pot', category: '물건' },
  { word: '꽃병', visionLabel: 'vase', category: '물건' },
  { word: '저금통', visionLabel: 'piggy bank', category: '물건' },
  { word: '트로피', visionLabel: 'trophy', category: '물건' },
  { word: '메달', visionLabel: 'medal', category: '물건' },
  { word: '왕관', visionLabel: 'crown', category: '물건' },
  { word: '반지', visionLabel: 'ring', category: '물건' },
  { word: '목걸이', visionLabel: 'necklace', category: '물건' },
  { word: '귀걸이', visionLabel: 'earring', category: '물건' },
  { word: '팔찌', visionLabel: 'bracelet', category: '물건' },
  { word: '브로치', visionLabel: 'brooch', category: '물건' },
  { word: '단추', visionLabel: 'button', category: '물건' },
  { word: '지퍼', visionLabel: 'zipper', category: '물건' },
  { word: '자석', visionLabel: 'magnet', category: '물건' },

  // ── 건물·장소 ────────────────────────────────────────────
  { word: '등대', visionLabel: 'lighthouse', category: '건물' },
  { word: '풍차', visionLabel: 'windmill', category: '건물' },
  { word: '성', visionLabel: 'castle', category: '건물' },
  { word: '피라미드', visionLabel: 'pyramid', category: '건물' },
  { word: '탑', visionLabel: 'tower', category: '건물' },
  { word: '다리', visionLabel: 'bridge', category: '건물' },
  { word: '터널', visionLabel: 'tunnel', category: '건물' },
  { word: '텐트', visionLabel: 'tent', category: '건물' },
  { word: '오두막', visionLabel: 'cabin', category: '건물' },
  { word: '헛간', visionLabel: 'barn', category: '건물' },
  { word: '교회', visionLabel: 'church', category: '건물' },
  { word: '절', visionLabel: 'temple', category: '건물' },
  { word: '우물', visionLabel: 'water well', category: '건물' },
  { word: '분수대', visionLabel: 'fountain', category: '건물' },
  { word: '관람차', visionLabel: 'ferris wheel', category: '건물' },

  // ── 자연 ─────────────────────────────────────────────────
  { word: '별', visionLabel: 'star', category: '자연' },
  { word: '달', visionLabel: 'crescent moon', category: '자연' },
  { word: '해', visionLabel: 'sun', category: '자연' },
  { word: '구름', visionLabel: 'cloud', category: '자연' },
  { word: '무지개', visionLabel: 'rainbow', category: '자연' },
  { word: '번개', visionLabel: 'lightning bolt', category: '자연' },
  { word: '눈송이', visionLabel: 'snowflake', category: '자연' },
  { word: '화산', visionLabel: 'volcano', category: '자연' },
  { word: '섬', visionLabel: 'island', category: '자연' },
  { word: '산', visionLabel: 'mountain', category: '자연' },
  { word: '파도', visionLabel: 'ocean wave', category: '자연' },
  { word: '폭포', visionLabel: 'waterfall', category: '자연' },
  { word: '사막', visionLabel: 'desert dune', category: '자연' },
  { word: '동굴', visionLabel: 'cave', category: '자연' },
  { word: '유성', visionLabel: 'shooting star', category: '자연' },

  // ── 식물 ─────────────────────────────────────────────────
  { word: '해바라기', visionLabel: 'sunflower', category: '식물' },
  { word: '튤립', visionLabel: 'tulip', category: '식물' },
  { word: '장미', visionLabel: 'rose', category: '식물' },
  { word: '민들레', visionLabel: 'dandelion', category: '식물' },
  { word: '선인장', visionLabel: 'cactus', category: '식물' },
  { word: '야자수', visionLabel: 'palm tree', category: '식물' },
  { word: '단풍잎', visionLabel: 'maple leaf', category: '식물' },
  { word: '클로버', visionLabel: 'clover', category: '식물' },
  { word: '대나무', visionLabel: 'bamboo', category: '식물' },
  { word: '소나무', visionLabel: 'pine tree', category: '식물' },
  { word: '버드나무', visionLabel: 'willow tree', category: '식물' },
  { word: '도토리', visionLabel: 'acorn', category: '식물' },
  { word: '솔방울', visionLabel: 'pine cone', category: '식물' },
  { word: '씨앗', visionLabel: 'seed', category: '식물' },
  { word: '새싹', visionLabel: 'sprout', category: '식물' },

  // ── 악기 ─────────────────────────────────────────────────
  { word: '기타', visionLabel: 'guitar', category: '악기' },
  { word: '바이올린', visionLabel: 'violin', category: '악기' },
  { word: '피아노', visionLabel: 'piano', category: '악기' },
  { word: '드럼', visionLabel: 'drum set', category: '악기' },
  { word: '트럼펫', visionLabel: 'trumpet', category: '악기' },
  { word: '색소폰', visionLabel: 'saxophone', category: '악기' },
  { word: '하프', visionLabel: 'harp', category: '악기' },
  { word: '아코디언', visionLabel: 'accordion', category: '악기' },
  { word: '탬버린', visionLabel: 'tambourine', category: '악기' },
  { word: '실로폰', visionLabel: 'xylophone', category: '악기' },
  { word: '하모니카', visionLabel: 'harmonica', category: '악기' },
  { word: '북', visionLabel: 'drum', category: '악기' },

  // ── 스포츠 ───────────────────────────────────────────────
  { word: '축구공', visionLabel: 'soccer ball', category: '스포츠' },
  { word: '농구공', visionLabel: 'basketball', category: '스포츠' },
  { word: '야구방망이', visionLabel: 'baseball bat', category: '스포츠' },
  { word: '테니스라켓', visionLabel: 'tennis racket', category: '스포츠' },
  { word: '배드민턴채', visionLabel: 'badminton racket', category: '스포츠' },
  { word: '골프채', visionLabel: 'golf club', category: '스포츠' },
  { word: '볼링핀', visionLabel: 'bowling pin', category: '스포츠' },
  { word: '다트판', visionLabel: 'dartboard', category: '스포츠' },
  { word: '스키', visionLabel: 'skis', category: '스포츠' },
  { word: '스노보드', visionLabel: 'snowboard', category: '스포츠' },
  { word: '서핑보드', visionLabel: 'surfboard', category: '스포츠' },
  { word: '낚싯대', visionLabel: 'fishing rod', category: '스포츠' },
  { word: '아령', visionLabel: 'dumbbell', category: '스포츠' },

  // ── 캐릭터 ───────────────────────────────────────────────
  { word: '눈사람', visionLabel: 'snowman', category: '캐릭터' },
  { word: '유령', visionLabel: 'ghost', category: '캐릭터' },
  { word: '로봇', visionLabel: 'robot', category: '캐릭터' },
  { word: '마녀', visionLabel: 'witch', category: '캐릭터' },
  { word: '해적', visionLabel: 'pirate', category: '캐릭터' },
  { word: '요정', visionLabel: 'fairy', category: '캐릭터' },
  { word: '용', visionLabel: 'dragon', category: '캐릭터' },

  // ── 모양·기호 ────────────────────────────────────────────
  { word: '하트', visionLabel: 'heart', category: '모양·기호' },
  { word: '물음표', visionLabel: 'question mark', category: '모양·기호' },
  { word: '화살표', visionLabel: 'arrow', category: '모양·기호' },
  { word: '톱니바퀴', visionLabel: 'gear', category: '모양·기호' },
] as const

/** 오답이지만 "결이 비슷한" 단어 — 오답 화면 문구 분기에만 쓰인다. */
const NEAR: Record<string, string[]> = {
  로켓: ['우주선', '미사일', '비행기'],
  상어: ['고래', '돌고래', '물고기'],
  케이크: ['빵', '도넛', '파이', '컵케이크'],
  문어: ['오징어', '해파리', '낙지'],
  헬리콥터: ['비행기', '드론', '잠자리'],
  고래: ['상어', '돌고래', '물고기'],
  돌고래: ['고래', '상어'],
  나비: ['나방', '잠자리', '벌'],
  비행기: ['헬리콥터', '새', '로켓'],
  기차: ['지하철', '트램', '버스'],
  별: ['달', '해', '불가사리'],
  하트: ['사랑', '풍선'],
  왕관: ['모자', '티아라'],
  거북이: ['달팽이', '개구리'],
  눈사람: ['사람', '유령'],
  버섯: ['우산', '나무'],
  우산: ['버섯', '양산', '파라솔'],
}

function dayIndex(d: Date) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
}

const ANCHOR_INDEX = dayIndex(new Date(`${ANCHOR.date}T00:00:00`))

export function roundForDate(d: Date): number {
  return ANCHOR.round + (dayIndex(d) - ANCHOR_INDEX)
}

export function todayRound(): number {
  return roundForDate(new Date())
}

export function dateForRound(round: number): Date {
  const d = new Date(`${ANCHOR.date}T00:00:00`)
  d.setDate(d.getDate() + (round - ANCHOR.round))
  return d
}

/** 회차 → ANSWERS 인덱스. #1 이 index 0, 이후 날마다 앞으로 진행하며 순환. */
function answerIndex(round: number): number {
  const forward = round - ANCHOR.round // 0 = 첫날(#1), 1 = 다음 날 …
  return ((forward % ANSWERS.length) + ANSWERS.length) % ANSWERS.length
}

/** 회차 → 정답 단어. 서버/클라이언트 공통. */
export function answerForRound(round: number): string {
  return ANSWERS[answerIndex(round)].word
}

/**
 * 채점용 고정 후보군(30개).
 *
 * 정답 목록이 365개로 늘었다고 후보를 전부 넣으면 (1) 요청마다 텍스트 인코딩이
 * 12배로 늘어 추론이 느려지고 (2) 점수 기준선(평균 오답 대비 evidence)이 흔들려
 * 지난 회차 점수와 비교가 안 된다. 그래서 후보군은 이 30개로 고정하고, 정답이
 * 여기 없으면 정답만 더한다 — #1~#6 은 전부 이 안에 있어 기존 점수와 동일하다.
 */
const VISION_BASELINE = [
  'rocket', 'shark', 'cake', 'scissors', 'octopus', 'helicopter',
  'candle', 'camel', 'castle', 'axe', 'heart', 'star',
  'bell', 'crown', 'tent', 'snail', 'sunflower', 'snowman',
  'banana', 'donut', 'mug', 'airplane', 'turtle', 'ghost',
  'robot', 'pyramid', 'windmill', 'ladder', 'hammer', 'butterfly',
] as const

/** 서버의 zero-shot 분류에 사용하는 후보군과 해당 회차의 정답 라벨. */
export function visionLabelsForRound(round: number): { candidates: string[]; target: string } {
  const target = ANSWERS[answerIndex(round)].visionLabel
  const candidates = VISION_BASELINE.includes(target as (typeof VISION_BASELINE)[number])
    ? [...VISION_BASELINE]
    : [...VISION_BASELINE, target]
  return { candidates, target }
}

export function nearWordsForRound(round: number): string[] {
  return NEAR[answerForRound(round)] ?? []
}

/* ── 단어 힌트 ─────────────────────────────────────────────────
   카테고리는 처음부터 공개(탐색 범위를 잡아주는 기본 정보).
   글자 수·초성은 처음부터 열 수 있지만 전적으로 본인 선택 — 열기 전엔 안 보인다.
   ──────────────────────────────────────────────────────────── */

/** 하루(회차당) 단어 맞히기 제한 — 그림이 메인이 되도록 브루트포스를 막는다. */
export const GUESS_LIMIT = 10

const CHOSUNG = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const

function chosungOf(word: string): string {
  return [...word]
    .map((ch) => {
      const code = ch.charCodeAt(0) - 0xac00
      if (code < 0 || code > 11171) return ch
      return CHOSUNG[Math.floor(code / 588)]
    })
    .join('')
}

export function hintsForRound(round: number): {
  category: string
  length: number
  chosung: string
} {
  const answer = ANSWERS[answerIndex(round)]
  return {
    category: answer.category,
    length: [...answer.word].length,
    chosung: chosungOf(answer.word),
  }
}

/** "7 · 29 (화)" */
export function formatHeaderDate(d: Date): string {
  const days = ['일', '월', '화', '수', '목', '금', '토']
  return `${d.getMonth() + 1} · ${d.getDate()} (${days[d.getDay()]})`
}

/** "7/28" */
export function formatShortDate(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}`
}

/** 다음 회차까지 남은 시간 (ms) */
export function msUntilNextRound(now = new Date()): number {
  const next = new Date(now)
  next.setHours(24, 0, 0, 0)
  return next.getTime() - now.getTime()
}

export function formatCountdown(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000))
  const h = String(Math.floor(t / 3600)).padStart(2, '0')
  const m = String(Math.floor((t % 3600) / 60)).padStart(2, '0')
  const s = String(t % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
}
