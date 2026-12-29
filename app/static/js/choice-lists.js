/** Longer searchable lists, loaded only when the phone form needs them.
 * One answer per line: English | Hindi | other spellings people type.
 * These are shortcuts, never limits: every field also accepts typed text.
 */
const rows=text=>text.trim().split('\n').map(line=>{const [en,hi,find='']=line.split('|');return {en,hi,find};});

// State | राज्य | City(other names)=शहर, …   A place without a state stands alone.
const places=`
||Delhi(New Delhi Dilli नई दिल्ली)=दिल्ली,Chandigarh=चंडीगढ़,Puducherry(Pondicherry पांडिचेरी)=पुदुचेरी
Rajasthan|राजस्थान|Jaipur=जयपुर,Jodhpur=जोधपुर,Udaipur=उदयपुर,Kota=कोटा,Ajmer=अजमेर,Bikaner=बीकानेर,Alwar=अलवर,Bharatpur=भरतपुर,Sikar=सीकर,Pali=पाली,Bhilwara=भीलवाड़ा,Sri Ganganagar(Ganganagar)=श्रीगंगानगर,Hanumangarh=हनुमानगढ़,Jhunjhunu=झुंझुनूं,Churu=चूरू,Nagaur=नागौर,Barmer=बाड़मेर,Jaisalmer=जैसलमेर,Jalore=जालौर,Sirohi=सिरोही,Chittorgarh=चित्तौड़गढ़,Banswara=बांसवाड़ा,Dungarpur=डूंगरपुर,Rajsamand=राजसमंद,Tonk=टोंक,Sawai Madhopur=सवाई माधोपुर,Dausa=दौसा,Karauli=करौली,Dholpur=धौलपुर,Bundi=बूंदी,Baran=बारां,Jhalawar=झालावाड़,Beawar=ब्यावर
Uttar Pradesh|उत्तर प्रदेश|Lucknow(Lakhnau)=लखनऊ,Kanpur=कानपुर,Varanasi(Banaras Benares Kashi बनारस काशी)=वाराणसी,Prayagraj(Allahabad Ilahabad इलाहाबाद)=प्रयागराज,Agra=आगरा,Meerut=मेरठ,Noida=नोएडा,Greater Noida=ग्रेटर नोएडा,Ghaziabad=गाज़ियाबाद,Bareilly=बरेली,Aligarh=अलीगढ़,Moradabad=मुरादाबाद,Saharanpur=सहारनपुर,Gorakhpur=गोरखपुर,Ayodhya(Faizabad फ़ैज़ाबाद)=अयोध्या,Jhansi=झांसी,Mathura=मथुरा,Vrindavan=वृंदावन,Firozabad=फ़िरोज़ाबाद,Muzaffarnagar=मुज़फ़्फ़रनगर,Shahjahanpur=शाहजहांपुर,Rampur=रामपुर,Etawah=इटावा,Mirzapur=मिर्ज़ापुर,Bulandshahr=बुलंदशहर,Hapur=हापुड़,Azamgarh=आज़मगढ़,Ballia=बलिया,Ghazipur=गाज़ीपुर,Jaunpur=जौनपुर,Sultanpur=सुल्तानपुर,Pratapgarh=प्रतापगढ़,Raebareli=रायबरेली,Sitapur=सीतापुर,Hardoi=हरदोई,Unnao=उन्नाव,Lakhimpur Kheri=लखीमपुर खीरी,Gonda=गोंडा,Basti=बस्ती,Deoria=देवरिया,Bahraich=बहराइच,Banda=बांदा,Mainpuri=मैनपुरी,Etah=एटा,Hathras=हाथरस,Bijnor=बिजनौर,Budaun=बदायूं,Pilibhit=पीलीभीत,Farrukhabad=फ़र्रुख़ाबाद,Fatehpur=फ़तेहपुर,Barabanki=बाराबंकी,Mau=मऊ,Kushinagar=कुशीनगर
Madhya Pradesh|मध्य प्रदेश|Bhopal=भोपाल,Indore=इंदौर,Gwalior=ग्वालियर,Jabalpur=जबलपुर,Ujjain=उज्जैन,Sagar=सागर,Dewas=देवास,Satna=सतना,Ratlam=रतलाम,Rewa=रीवा,Katni=कटनी,Singrauli=सिंगरौली,Burhanpur=बुरहानपुर,Khandwa=खंडवा,Khargone=खरगोन,Bhind=भिंड,Morena=मुरैना,Shivpuri=शिवपुरी,Guna=गुना,Vidisha=विदिशा,Chhindwara=छिंदवाड़ा,Mandsaur=मंदसौर,Neemuch=नीमच,Narmadapuram(Hoshangabad होशंगाबाद)=नर्मदापुरम,Itarsi=इटारसी,Betul=बैतूल,Damoh=दमोह,Chhatarpur=छतरपुर,Seoni=सिवनी,Balaghat=बालाघाट,Dhar=धार,Shahdol=शहडोल
Bihar|बिहार|Patna=पटना,Gaya=गया,Bhagalpur=भागलपुर,Muzaffarpur=मुज़फ़्फ़रपुर,Darbhanga=दरभंगा,Purnia=पूर्णिया,Ara(Arrah)=आरा,Begusarai=बेगूसराय,Katihar=कटिहार,Munger=मुंगेर,Chhapra=छपरा,Hajipur=हाजीपुर,Sasaram=सासाराम,Bettiah=बेतिया,Motihari=मोतिहारी,Siwan=सिवान,Gopalganj=गोपालगंज,Samastipur=समस्तीपुर,Madhubani=मधुबनी,Sitamarhi=सीतामढ़ी,Saharsa=सहरसा,Bihar Sharif(Nalanda नालंदा)=बिहार शरीफ़,Nawada=नवादा,Jehanabad=जहानाबाद,Aurangabad=औरंगाबाद,Buxar=बक्सर,Kishanganj=किशनगंज,Araria=अररिया
Jharkhand|झारखंड|Ranchi=रांची,Jamshedpur(Tatanagar टाटानगर)=जमशेदपुर,Dhanbad=धनबाद,Bokaro=बोकारो,Deoghar=देवघर,Hazaribagh=हज़ारीबाग,Giridih=गिरिडीह,Ramgarh=रामगढ़,Dumka=दुमका,Daltonganj(Medininagar मेदिनीनगर)=डाल्टनगंज,Chaibasa=चाईबासा
Chhattisgarh|छत्तीसगढ़|Raipur=रायपुर,Bhilai=भिलाई,Durg=दुर्ग,Bilaspur=बिलासपुर,Korba=कोरबा,Rajnandgaon=राजनांदगांव,Raigarh=रायगढ़,Jagdalpur=जगदलपुर,Ambikapur=अंबिकापुर,Dhamtari=धमतरी
Uttarakhand|उत्तराखंड|Dehradun=देहरादून,Haridwar=हरिद्वार,Rishikesh=ऋषिकेश,Haldwani=हल्द्वानी,Roorkee=रुड़की,Nainital=नैनीताल,Rudrapur=रुद्रपुर,Kashipur=काशीपुर,Almora=अल्मोड़ा,Pithoragarh=पिथौरागढ़,Kotdwar=कोटद्वार
Haryana|हरियाणा|Gurugram(Gurgaon गुड़गांव)=गुरुग्राम,Faridabad=फ़रीदाबाद,Panipat=पानीपत,Ambala=अंबाला,Karnal=करनाल,Rohtak=रोहतक,Hisar=हिसार,Sonipat=सोनीपत,Yamunanagar=यमुनानगर,Panchkula=पंचकूला,Bhiwani=भिवानी,Sirsa=सिरसा,Rewari=रेवाड़ी,Kurukshetra=कुरुक्षेत्र,Kaithal=कैथल,Jind=जींद,Bahadurgarh=बहादुरगढ़,Palwal=पलवल,Narnaul=नारनौल,Fatehabad=फ़तेहाबाद,Jhajjar=झज्जर
Punjab|पंजाब|Ludhiana=लुधियाना,Amritsar=अमृतसर,Jalandhar=जालंधर,Patiala=पटियाला,Bathinda(Bhatinda)=बठिंडा,Mohali=मोहाली,Pathankot=पठानकोट,Hoshiarpur=होशियारपुर,Moga=मोगा,Firozpur=फ़िरोज़पुर,Kapurthala=कपूरथला,Sangrur=संगरूर,Gurdaspur=गुरदासपुर,Abohar=अबोहर,Phagwara=फगवाड़ा,Barnala=बरनाला
Himachal Pradesh|हिमाचल प्रदेश|Shimla=शिमला,Mandi=मंडी,Dharamshala=धर्मशाला,Solan=सोलन,Kullu=कुल्लू,Una=ऊना,Hamirpur=हमीरपुर,Bilaspur=बिलासपुर,Kangra=कांगड़ा,Chamba=चंबा
Jammu & Kashmir|जम्मू और कश्मीर|Jammu=जम्मू,Srinagar=श्रीनगर,Anantnag=अनंतनाग,Baramulla=बारामूला,Udhampur=उधमपुर,Kathua=कठुआ
Ladakh|लद्दाख|Leh=लेह
Gujarat|गुजरात|Ahmedabad(Amdavad)=अहमदाबाद,Surat=सूरत,Vadodara(Baroda बड़ौदा)=वडोदरा,Rajkot=राजकोट,Bhavnagar=भावनगर,Jamnagar=जामनगर,Gandhinagar=गांधीनगर,Junagadh=जूनागढ़,Anand=आणंद,Nadiad=नडियाद,Mehsana=मेहसाणा,Navsari=नवसारी,Bharuch=भरूच,Vapi=वापी,Valsad=वलसाड,Morbi=मोरबी,Bhuj=भुज,Gandhidham=गांधीधाम,Porbandar=पोरबंदर,Palanpur=पालनपुर,Surendranagar=सुरेंद्रनगर,Godhra=गोधरा
Maharashtra|महाराष्ट्र|Mumbai(Bombay बंबई)=मुंबई,Pune(Poona)=पुणे,Nagpur=नागपुर,Nashik=नासिक,Thane=ठाणे,Navi Mumbai=नवी मुंबई,Chhatrapati Sambhajinagar(Aurangabad औरंगाबाद)=छत्रपति संभाजीनगर,Solapur=सोलापुर,Kolhapur=कोल्हापुर,Amravati=अमरावती,Akola=अकोला,Jalgaon=जलगांव,Sangli=सांगली,Satara=सातारा,Ahilyanagar(Ahmednagar अहमदनगर)=अहिल्यानगर,Latur=लातूर,Nanded=नांदेड़,Dhule=धुले,Chandrapur=चंद्रपुर,Ratnagiri=रत्नागिरी,Kalyan=कल्याण,Panvel=पनवेल,Yavatmal=यवतमाल,Gondia=गोंदिया,Wardha=वर्धा,Parbhani=परभणी
Goa|गोवा|Panaji(Panjim)=पणजी,Margao=मडगांव,Vasco da Gama=वास्को द गामा
Karnataka|कर्नाटक|Bengaluru(Bangalore बैंगलोर)=बेंगलुरु,Mysuru(Mysore मैसूर)=मैसूरु,Mangaluru(Mangalore मैंगलोर)=मंगलुरु,Hubballi(Hubli)=हुबली,Belagavi(Belgaum बेलगाम)=बेलगावी,Davanagere=दावणगेरे,Ballari(Bellary)=बल्लारी,Kalaburagi(Gulbarga गुलबर्गा)=कलबुर्गी,Shivamogga(Shimoga)=शिवमोग्गा,Tumakuru(Tumkur)=तुमकुरु,Udupi=उडुपी
Telangana|तेलंगाना|Hyderabad=हैदराबाद,Secunderabad=सिकंदराबाद,Warangal=वारंगल,Karimnagar=करीमनगर,Nizamabad=निज़ामाबाद,Khammam=खम्मम
Andhra Pradesh|आंध्र प्रदेश|Visakhapatnam(Vizag विज़ाग)=विशाखापत्तनम,Vijayawada=विजयवाड़ा,Guntur=गुंटूर,Tirupati=तिरुपति,Nellore=नेल्लोर,Kurnool=कुरनूल,Rajahmundry=राजमुंदरी,Kakinada=काकीनाडा,Anantapur=अनंतपुर
Tamil Nadu|तमिलनाडु|Chennai(Madras मद्रास)=चेन्नई,Coimbatore=कोयंबटूर,Madurai=मदुरै,Tiruchirappalli(Trichy)=तिरुचिरापल्ली,Salem=सेलम,Tirunelveli=तिरुनेलवेली,Vellore=वेल्लोर,Erode=इरोड,Tiruppur=तिरुप्पुर,Thanjavur=तंजावुर
Kerala|केरल|Kochi(Cochin Ernakulam कोचीन)=कोच्चि,Thiruvananthapuram(Trivandrum)=तिरुवनंतपुरम,Kozhikode(Calicut कालीकट)=कोझिकोड,Thrissur=त्रिशूर,Kollam=कोल्लम,Kannur=कन्नूर,Kottayam=कोट्टायम,Palakkad=पलक्कड़
West Bengal|पश्चिम बंगाल|Kolkata(Calcutta कलकत्ता)=कोलकाता,Howrah=हावड़ा,Siliguri=सिलीगुड़ी,Durgapur=दुर्गापुर,Asansol=आसनसोल,Darjeeling=दार्जिलिंग,Bardhaman(Burdwan)=बर्धमान,Kharagpur=खड़गपुर,Malda=मालदा
Odisha|ओडिशा|Bhubaneswar=भुवनेश्वर,Cuttack=कटक,Rourkela=राउरकेला,Puri=पुरी,Sambalpur=संबलपुर,Berhampur(Brahmapur)=ब्रह्मपुर,Balasore=बालासोर
Assam|असम|Guwahati=गुवाहाटी,Dibrugarh=डिब्रूगढ़,Silchar=सिलचर,Jorhat=जोरहाट,Tezpur=तेज़पुर
Meghalaya|मेघालय|Shillong=शिलांग
Manipur|मणिपुर|Imphal=इंफाल
Tripura|त्रिपुरा|Agartala=अगरतला
Mizoram|मिज़ोरम|Aizawl=आइज़ोल
Nagaland|नागालैंड|Kohima=कोहिमा,Dimapur=दीमापुर
Arunachal Pradesh|अरुणाचल प्रदेश|Itanagar=ईटानगर
Sikkim|सिक्किम|Gangtok=गंगटोक
Andaman & Nicobar|अंडमान और निकोबार|Port Blair(Sri Vijaya Puram)=पोर्ट ब्लेयर
Nepal|नेपाल|Kathmandu=काठमांडू
UAE|यूएई|Dubai=दुबई,Abu Dhabi=अबू धाबी
UK|यूके|London=लंदन
USA|अमेरिका|New York=न्यूयॉर्क,San Francisco=सैन फ़्रांसिस्को,Dallas=डलास,Chicago=शिकागो
Canada|कनाडा|Toronto=टोरंटो,Vancouver=वैंकूवर
Australia|ऑस्ट्रेलिया|Sydney=सिडनी,Melbourne=मेलबर्न
||Singapore=सिंगापुर
`;
export const cities=places.trim().split('\n').flatMap(line=>{
 const [state,stateHi,list]=line.split('|');
 return list.split(',').map(item=>{
  const [,name,find='',hi]=item.match(/^([^(=]+)(?:\(([^)]*)\))?=(.+)$/);
  return {en:state?`${name}, ${state}`:name,hi:stateHi?`${hi}, ${stateHi}`:hi,find};
 });
});

export const professions=rows(`
Software Engineer|सॉफ़्टवेयर इंजीनियर|developer programmer coder IT job
Engineer|इंजीनियर|abhiyanta अभियंता
Civil Engineer|सिविल इंजीनियर|
Mechanical Engineer|मैकेनिकल इंजीनियर|
Electrical Engineer|इलेक्ट्रिकल इंजीनियर|
Data Analyst|डेटा एनालिस्ट|
Data Scientist|डेटा साइंटिस्ट|
Government Employee|सरकारी कर्मचारी|sarkari naukri job service govt सरकारी नौकरी
Private Sector Employee|निजी कंपनी में कार्यरत|private job naukri प्राइवेट नौकरी
Teacher|शिक्षक|shikshak adhyapak master अध्यापक शिक्षिका अध्यापिका
Government Teacher|सरकारी शिक्षक|sarkari shikshak adhyapak govt
Professor|प्रोफ़ेसर|lecturer pradhyapak व्याख्याता प्राध्यापक
Principal|प्रधानाचार्य|pradhanacharya headmaster प्रिंसिपल
Doctor|डॉक्टर|chikitsak physician चिकित्सक
Dentist|दंत चिकित्सक|dant डेंटिस्ट
Ayurvedic Doctor|आयुर्वेदिक चिकित्सक|vaidya वैद्य
Homeopathic Doctor|होम्योपैथिक चिकित्सक|
Veterinary Doctor|पशु चिकित्सक|vet pashu
Nurse|नर्स|nursing staff
Pharmacist|फार्मासिस्ट|chemist medical store
Physiotherapist|फिज़ियोथेरेपिस्ट|
Lab Technician|लैब तकनीशियन|
Chartered Accountant (CA)|चार्टर्ड अकाउंटेंट (सीए)|
Company Secretary (CS)|कंपनी सेक्रेटरी (सीएस)|
Accountant|अकाउंटेंट|lekhakar munim लेखाकार मुनीम
Bank Employee|बैंक कर्मचारी|banker bank job clerk
Bank Manager|बैंक मैनेजर|
Bank PO|बैंक पीओ|probationary officer
Business Owner|व्यवसायी|vyavsay businessman business vyapar self employed बिज़नेस व्यापार
Shopkeeper|दुकानदार|dukandar shop dukan दुकान
Trader|व्यापारी|vyapari wholesale
Farmer|किसान|kisan kheti krishi agriculture खेती कृषि
Contractor|ठेकेदार|thekedar
Builder|बिल्डर|real estate
Property Dealer|प्रॉपर्टी डीलर|real estate
Transport Business|ट्रांसपोर्ट व्यवसाय|
Entrepreneur|उद्यमी|startup founder udyami
Lawyer|वकील|vakil advocate adhivakta एडवोकेट अधिवक्ता
Judge|न्यायाधीश|nyayadhish जज
Police Officer|पुलिस अधिकारी|inspector daroga दरोगा
Police Constable|पुलिस कांस्टेबल|sipahi सिपाही
Army|भारतीय सेना|sena soldier fauji defence फ़ौजी सैनिक
Air Force|भारतीय वायु सेना|vayu sena defence
Navy|भारतीय नौसेना|nausena defence
Paramilitary Forces|अर्धसैनिक बल|crpf bsf cisf itbp ssb
IAS Officer|आईएएस अधिकारी|civil services collector
IPS Officer|आईपीएस अधिकारी|civil services
State Civil Services Officer|राज्य प्रशासनिक सेवा अधिकारी|pcs ras sdm tehsildar
Railway Employee|रेलवे कर्मचारी|
Post Office Employee|डाक विभाग कर्मचारी|dak postman
Electricity Department|बिजली विभाग|bijli
Clerk|क्लर्क|babu lipik लिपिक बाबू
Patwari|पटवारी|lekhpal लेखपाल
Village Development Officer|ग्राम विकास अधिकारी|gram sevak vdo ग्राम सेवक
Anganwadi Worker|आंगनवाड़ी कार्यकर्ता|
Manager|मैनेजर|prabandhak प्रबंधक
HR Professional|एचआर प्रोफेशनल|human resources
Sales Executive|सेल्स एग्ज़ीक्यूटिव|bikri
Marketing Professional|मार्केटिंग प्रोफेशनल|
Digital Marketer|डिजिटल मार्केटर|
Insurance Advisor|बीमा सलाहकार|lic agent bima
Consultant|सलाहकार|कंसल्टेंट
Business Analyst|बिज़नेस एनालिस्ट|
Investment Banker|इन्वेस्टमेंट बैंकर|
Architect|वास्तुकार|आर्किटेक्ट
Interior Designer|इंटीरियर डिज़ाइनर|
Graphic Designer|ग्राफ़िक डिज़ाइनर|
Product Designer|प्रोडक्ट डिज़ाइनर|ux ui
Fashion Designer|फ़ैशन डिज़ाइनर|
Tailor|दर्ज़ी|darji silai boutique सिलाई बुटीक
Beautician|ब्यूटीशियन|parlour makeup पार्लर
Chef|शेफ़|cook halwai हलवाई
Hotel Management|होटल मैनेजमेंट|restaurant
Photographer|फ़ोटोग्राफ़र|
Journalist|पत्रकार|patrakar reporter
Writer|लेखक|lekhak लेखिका
Artist|कलाकार|kalakar
Musician|संगीतकार|sangeet singer गायक
Yoga Instructor|योग प्रशिक्षक|
Gym Trainer|जिम ट्रेनर|fitness coach
Pilot|पायलट|
Cabin Crew|केबिन क्रू|air hostess एयर होस्टेस
Merchant Navy|मर्चेंट नेवी|ship
Scientist|वैज्ञानिक|vaigyanik
Researcher|शोधकर्ता|phd scholar research शोधार्थी
Social Worker|समाजसेवी|ngo samaj sevak
Priest|पुजारी|pandit pujari पंडित
Electrician|इलेक्ट्रीशियन|
Mechanic|मैकेनिक|
Technician|तकनीशियन|
Driver|ड्राइवर|chalak चालक
Supervisor|सुपरवाइज़र|
Security Guard|सुरक्षा गार्ड|
Factory Worker|फ़ैक्ट्री कर्मचारी|karkhana
Customer Support|कस्टमर सपोर्ट|call centre bpo
Freelancer|फ्रीलांसर|
Student|विद्यार्थी|padhai studying chhatra छात्र छात्रा
Preparing for Government Exams|सरकारी परीक्षा की तैयारी|competitive exam upsc ssc taiyari
Homemaker|गृहिणी|housewife grihini ghar gharelu
Retired|सेवानिवृत्त|retire riteyar रिटायर
Retired Government Employee|सेवानिवृत्त सरकारी कर्मचारी|sarkari रिटायर
Retired Teacher|सेवानिवृत्त शिक्षक|adhyapak रिटायर
Retired Army Personnel|सेवानिवृत्त सैनिक|fauji ex serviceman भूतपूर्व सैनिक
Not working at present|अभी कार्यरत नहीं|unemployed
`);

export const subjects=rows(`
Computer Science|कंप्यूटर साइंस|cse cs
Information Technology|सूचना प्रौद्योगिकी|it
Artificial Intelligence & Data Science|आर्टिफ़िशियल इंटेलिजेंस और डेटा साइंस|ai ml machine learning
Electronics & Communication|इलेक्ट्रॉनिक्स और कम्युनिकेशन|ece
Electrical Engineering|इलेक्ट्रिकल इंजीनियरिंग|eee ee
Mechanical Engineering|मैकेनिकल इंजीनियरिंग|
Civil Engineering|सिविल इंजीनियरिंग|
Chemical Engineering|केमिकल इंजीनियरिंग|
Automobile Engineering|ऑटोमोबाइल इंजीनियरिंग|
Biotechnology|बायोटेक्नोलॉजी|
Commerce|वाणिज्य|vanijya कॉमर्स
Accounting & Finance|लेखा और वित्त|accounts
Finance|वित्त|फ़ाइनेंस
Marketing|मार्केटिंग|
Human Resources|मानव संसाधन|hr
Business Administration|व्यवसाय प्रबंधन|management
International Business|अंतरराष्ट्रीय व्यापार|
Economics|अर्थशास्त्र|arthashastra
Banking|बैंकिंग|
Taxation|कराधान|tax gst
Arts|कला|kala आर्ट्स humanities मानविकी
Hindi|हिन्दी|sahitya साहित्य
English|अंग्रेज़ी|angrezi literature
Sanskrit|संस्कृत|
Urdu|उर्दू|
History|इतिहास|itihas
Political Science|राजनीति विज्ञान|rajniti
Geography|भूगोल|bhugol
Sociology|समाजशास्त्र|samajshastra
Psychology|मनोविज्ञान|manovigyan
Philosophy|दर्शनशास्त्र|darshan
Public Administration|लोक प्रशासन|lok prashasan
Home Science|गृह विज्ञान|grih vigyan
Social Work|समाज कार्य|msw
Science|विज्ञान|vigyan साइंस
Physics|भौतिकी|bhautiki
Chemistry|रसायन विज्ञान|rasayan
Mathematics|गणित|ganit maths
Biology|जीव विज्ञान|jeev
Botany|वनस्पति विज्ञान|vanaspati
Zoology|प्राणि विज्ञान|prani
Microbiology|सूक्ष्मजीव विज्ञान|
Statistics|सांख्यिकी|sankhyiki
Environmental Science|पर्यावरण विज्ञान|paryavaran
Agriculture|कृषि|krishi kheti
Medicine|चिकित्सा|mbbs
Surgery|शल्य चिकित्सा|सर्जरी
Paediatrics|बाल रोग|pediatrics
Gynaecology|स्त्री रोग|
Dental Science|दंत चिकित्सा|
Ayurveda|आयुर्वेद|
Homeopathy|होम्योपैथी|
Nursing|नर्सिंग|
Pharmacy|फार्मेसी|
Physiotherapy|फिज़ियोथेरेपी|
Law|विधि|kanoon कानून llb
Education|शिक्षाशास्त्र|bed teaching
Physical Education|शारीरिक शिक्षा|sports
Library Science|पुस्तकालय विज्ञान|
Journalism & Mass Communication|पत्रकारिता और जनसंचार|media
Fine Arts|ललित कला|painting
Music|संगीत|sangeet
Fashion Design|फ़ैशन डिज़ाइन|
Interior Design|इंटीरियर डिज़ाइन|
Architecture|वास्तुकला|
Hotel Management|होटल प्रबंधन|
Travel & Tourism|यात्रा और पर्यटन|
Electrician Trade|इलेक्ट्रीशियन ट्रेड|iti
Fitter Trade|फ़िटर ट्रेड|iti
`);

const iit=[['Bombay','बॉम्बे','mumbai'],['Delhi','दिल्ली',''],['Madras','मद्रास','chennai'],['Kanpur','कानपुर',''],['Kharagpur','खड़गपुर',''],['Roorkee','रुड़की',''],['Guwahati','गुवाहाटी',''],['Hyderabad','हैदराबाद',''],['(BHU) Varanasi','(बीएचयू) वाराणसी','banaras'],['(ISM) Dhanbad','(आईएसएम) धनबाद',''],['Indore','इंदौर',''],['Jodhpur','जोधपुर',''],['Patna','पटना',''],['Ropar','रोपड़',''],['Mandi','मंडी',''],['Gandhinagar','गांधीनगर',''],['Bhubaneswar','भुवनेश्वर',''],['Jammu','जम्मू',''],['Bhilai','भिलाई',''],['Tirupati','तिरुपति',''],['Palakkad','पलक्कड़',''],['Dharwad','धारवाड़',''],['Goa','गोवा','']];
const iim=[['Ahmedabad','अहमदाबाद'],['Bangalore','बैंगलोर'],['Calcutta','कलकत्ता'],['Lucknow','लखनऊ'],['Indore','इंदौर'],['Kozhikode','कोझिकोड'],['Udaipur','उदयपुर'],['Raipur','रायपुर'],['Ranchi','रांची'],['Rohtak','रोहतक'],['Kashipur','काशीपुर'],['Nagpur','नागपुर'],['Shillong','शिलांग'],['Trichy','त्रिची'],['Bodh Gaya','बोधगया'],['Amritsar','अमृतसर'],['Jammu','जम्मू'],['Sambalpur','संबलपुर'],['Sirmaur','सिरमौर'],['Visakhapatnam','विशाखापत्तनम']];
const aiims=[['Delhi','दिल्ली'],['Jodhpur','जोधपुर'],['Bhopal','भोपाल'],['Patna','पटना'],['Raipur','रायपुर'],['Rishikesh','ऋषिकेश'],['Bhubaneswar','भुवनेश्वर'],['Nagpur','नागपुर'],['Gorakhpur','गोरखपुर']];
export const colleges=[...rows(`
University of Delhi|दिल्ली विश्वविद्यालय|du delhi university dilli vishwavidyalaya
Banaras Hindu University (BHU)|काशी हिन्दू विश्वविद्यालय (बीएचयू)|varanasi kashi
Jawaharlal Nehru University (JNU)|जवाहरलाल नेहरू विश्वविद्यालय (जेएनयू)|delhi
University of Rajasthan|राजस्थान विश्वविद्यालय|jaipur rajasthan university ru
University of Allahabad|इलाहाबाद विश्वविद्यालय|prayagraj allahabad university
University of Lucknow|लखनऊ विश्वविद्यालय|lucknow university
Aligarh Muslim University (AMU)|अलीगढ़ मुस्लिम विश्वविद्यालय (एएमयू)|
Jamia Millia Islamia|जामिया मिल्लिया इस्लामिया|delhi
IGNOU|इग्नू|indira gandhi national open university distance मुक्त विश्वविद्यालय
University of Mumbai|मुंबई विश्वविद्यालय|bombay mumbai university
Savitribai Phule Pune University|सावित्रीबाई फुले पुणे विश्वविद्यालय|pune university sppu
Panjab University|पंजाब विश्वविद्यालय, चंडीगढ़|chandigarh punjab university
Punjabi University, Patiala|पंजाबी विश्वविद्यालय, पटियाला|
Guru Nanak Dev University|गुरु नानक देव विश्वविद्यालय|amritsar gndu
Kurukshetra University|कुरुक्षेत्र विश्वविद्यालय|
Maharshi Dayanand University|महर्षि दयानंद विश्वविद्यालय|rohtak mdu
Chaudhary Charan Singh University|चौधरी चरण सिंह विश्वविद्यालय|meerut ccsu
Dr. Bhimrao Ambedkar University, Agra|डॉ. भीमराव आंबेडकर विश्वविद्यालय, आगरा|agra university
Chhatrapati Shahu Ji Maharaj University|छत्रपति शाहूजी महाराज विश्वविद्यालय|kanpur university csjmu
Deen Dayal Upadhyaya Gorakhpur University|दीन दयाल उपाध्याय गोरखपुर विश्वविद्यालय|ddu
Mahatma Gandhi Kashi Vidyapith|महात्मा गांधी काशी विद्यापीठ|varanasi
Veer Bahadur Singh Purvanchal University|वीर बहादुर सिंह पूर्वांचल विश्वविद्यालय|jaunpur
MJP Rohilkhand University|महात्मा ज्योतिबा फुले रुहेलखंड विश्वविद्यालय|bareilly
Bundelkhand University|बुंदेलखंड विश्वविद्यालय|jhansi
Babasaheb Bhimrao Ambedkar University, Lucknow|बाबासाहेब भीमराव आंबेडकर विश्वविद्यालय, लखनऊ|bbau
Dr. A.P.J. Abdul Kalam Technical University (AKTU)|डॉ. ए.पी.जे. अब्दुल कलाम प्राविधिक विश्वविद्यालय (एकेटीयू)|uptu lucknow
King George's Medical University|किंग जॉर्ज चिकित्सा विश्वविद्यालय|kgmu lucknow
Jai Narain Vyas University|जय नारायण व्यास विश्वविद्यालय|jodhpur jnvu
Mohanlal Sukhadia University|मोहनलाल सुखाड़िया विश्वविद्यालय|udaipur mlsu
Maharshi Dayanand Saraswati University|महर्षि दयानंद सरस्वती विश्वविद्यालय|ajmer mdsu
University of Kota|कोटा विश्वविद्यालय|
Vardhman Mahaveer Open University|वर्धमान महावीर खुला विश्वविद्यालय|kota vmou
Rajasthan Technical University|राजस्थान तकनीकी विश्वविद्यालय|kota rtu
Pandit Deendayal Upadhyaya Shekhawati University|पंडित दीनदयाल उपाध्याय शेखावाटी विश्वविद्यालय|sikar
Maharaja Ganga Singh University|महाराजा गंगा सिंह विश्वविद्यालय|bikaner mgsu
Banasthali Vidyapith|वनस्थली विद्यापीठ|rajasthan
Manipal University Jaipur|मणिपाल विश्वविद्यालय जयपुर|
Sawai Man Singh Medical College|सवाई मानसिंह मेडिकल कॉलेज|sms jaipur
Devi Ahilya Vishwavidyalaya|देवी अहिल्या विश्वविद्यालय|indore davv
Barkatullah University|बरकतउल्ला विश्वविद्यालय|bhopal
Jiwaji University|जीवाजी विश्वविद्यालय|gwalior
Rani Durgavati University|रानी दुर्गावती विश्वविद्यालय|jabalpur
Vikram University|विक्रम विश्वविद्यालय|ujjain
Dr. Harisingh Gour University|डॉ. हरीसिंह गौर विश्वविद्यालय|sagar
Rajiv Gandhi Proudyogiki Vishwavidyalaya|राजीव गांधी प्रौद्योगिकी विश्वविद्यालय|rgpv bhopal
Patna University|पटना विश्वविद्यालय|
Magadh University|मगध विश्वविद्यालय|gaya bodh
Lalit Narayan Mithila University|ललित नारायण मिथिला विश्वविद्यालय|darbhanga lnmu
Babasaheb Bhimrao Ambedkar Bihar University|बाबासाहेब भीमराव आंबेडकर बिहार विश्वविद्यालय|muzaffarpur
Veer Kunwar Singh University|वीर कुंवर सिंह विश्वविद्यालय|ara arrah
Nalanda Open University|नालंदा खुला विश्वविद्यालय|patna
Ranchi University|रांची विश्वविद्यालय|
Vinoba Bhave University|विनोबा भावे विश्वविद्यालय|hazaribagh
Pt. Ravishankar Shukla University|पं. रविशंकर शुक्ल विश्वविद्यालय|raipur
Hemvati Nandan Bahuguna Garhwal University|हेमवती नंदन बहुगुणा गढ़वाल विश्वविद्यालय|srinagar hnbgu uttarakhand
Kumaun University|कुमाऊं विश्वविद्यालय|nainital
Graphic Era University|ग्राफ़िक एरा विश्वविद्यालय|dehradun
Himachal Pradesh University|हिमाचल प्रदेश विश्वविद्यालय|shimla
University of Jammu|जम्मू विश्वविद्यालय|
University of Kashmir|कश्मीर विश्वविद्यालय|srinagar
Gujarat University|गुजरात विश्वविद्यालय|ahmedabad
The Maharaja Sayajirao University of Baroda|महाराजा सयाजीराव विश्वविद्यालय, बड़ौदा|msu vadodara
Saurashtra University|सौराष्ट्र विश्वविद्यालय|rajkot
Sardar Patel University|सरदार पटेल विश्वविद्यालय|anand vallabh vidyanagar
Rashtrasant Tukadoji Maharaj Nagpur University|राष्ट्रसंत तुकडोजी महाराज नागपुर विश्वविद्यालय|rtmnu
Shivaji University|शिवाजी विश्वविद्यालय|kolhapur
SNDT Women's University|एसएनडीटी महिला विश्वविद्यालय|mumbai
University of Calcutta|कलकत्ता विश्वविद्यालय|kolkata calcutta university
Jadavpur University|जादवपुर विश्वविद्यालय|kolkata
Visva-Bharati University|विश्व-भारती विश्वविद्यालय|shantiniketan
Utkal University|उत्कल विश्वविद्यालय|bhubaneswar
Gauhati University|गौहाटी विश्वविद्यालय|guwahati
Osmania University|उस्मानिया विश्वविद्यालय|hyderabad
University of Hyderabad|हैदराबाद विश्वविद्यालय|
Andhra University|आंध्र विश्वविद्यालय|visakhapatnam vizag
University of Madras|मद्रास विश्वविद्यालय|chennai madras university
Anna University|अन्ना विश्वविद्यालय|chennai
Bangalore University|बैंगलोर विश्वविद्यालय|bengaluru
University of Mysore|मैसूर विश्वविद्यालय|mysuru
Visvesvaraya Technological University (VTU)|विश्वेश्वरैया प्रौद्योगिकी विश्वविद्यालय (वीटीयू)|belagavi karnataka
University of Kerala|केरल विश्वविद्यालय|
Guru Gobind Singh Indraprastha University|गुरु गोबिंद सिंह इंद्रप्रस्थ विश्वविद्यालय|ggsipu ip university delhi
Delhi Technological University (DTU)|दिल्ली प्रौद्योगिकी विश्वविद्यालय (डीटीयू)|dce
Netaji Subhas University of Technology|नेताजी सुभाष प्रौद्योगिकी विश्वविद्यालय|nsut nsit delhi
St. Stephen's College, Delhi|सेंट स्टीफ़ंस कॉलेज, दिल्ली|du
Shri Ram College of Commerce (SRCC)|श्री राम कॉलेज ऑफ़ कॉमर्स (एसआरसीसी)|delhi du
Hindu College, Delhi|हिन्दू कॉलेज, दिल्ली|du
Miranda House|मिरांडा हाउस|delhi du
Lady Shri Ram College|लेडी श्री राम कॉलेज|lsr delhi du
Hansraj College|हंसराज कॉलेज|delhi du
Lady Hardinge Medical College|लेडी हार्डिंग मेडिकल कॉलेज|delhi
Maulana Azad Medical College|मौलाना आज़ाद मेडिकल कॉलेज|delhi mamc
Christian Medical College, Vellore|क्रिश्चियन मेडिकल कॉलेज, वेल्लोर|cmc
BITS Pilani|बिट्स पिलानी|birla institute of technology and science
Birla Institute of Technology, Mesra|बिरला प्रौद्योगिकी संस्थान, मेसरा|bit ranchi
Vellore Institute of Technology (VIT)|वेल्लोर प्रौद्योगिकी संस्थान (वीआईटी)|
SRM Institute of Science and Technology|एसआरएम विज्ञान और प्रौद्योगिकी संस्थान|chennai university
Manipal Academy of Higher Education|मणिपाल उच्च शिक्षा अकादमी|university
Amity University|एमिटी विश्वविद्यालय|noida jaipur
Lovely Professional University (LPU)|लवली प्रोफ़ेशनल यूनिवर्सिटी (एलपीयू)|jalandhar punjab
Chandigarh University|चंडीगढ़ यूनिवर्सिटी|mohali
Sharda University|शारदा विश्वविद्यालय|greater noida
Thapar Institute|थापर संस्थान|patiala engineering
Symbiosis International University|सिम्बायोसिस अंतरराष्ट्रीय विश्वविद्यालय|pune
Christ University|क्राइस्ट विश्वविद्यालय|bengaluru bangalore
Narsee Monjee Institute (NMIMS)|नरसी मोनजी संस्थान (एनएमआईएमएस)|mumbai
XLRI Jamshedpur|एक्सएलआरआई जमशेदपुर|
Tata Institute of Social Sciences (TISS)|टाटा सामाजिक विज्ञान संस्थान|mumbai
Indian Statistical Institute|भारतीय सांख्यिकी संस्थान|isi kolkata
Indian Institute of Science (IISc)|भारतीय विज्ञान संस्थान (आईआईएससी)|bengaluru bangalore
National Institute of Design (NID)|राष्ट्रीय डिज़ाइन संस्थान (एनआईडी)|ahmedabad
National Institute of Fashion Technology (NIFT)|राष्ट्रीय फ़ैशन प्रौद्योगिकी संस्थान (निफ़्ट)|
National Law School of India University|नेशनल लॉ स्कूल ऑफ़ इंडिया यूनिवर्सिटी|nlsiu bengaluru
MNIT Jaipur|एमएनआईटी जयपुर|malaviya nit engineering
MNNIT Allahabad|एमएनएनआईटी इलाहाबाद|motilal nehru nit prayagraj
MANIT Bhopal|मैनिट भोपाल|maulana azad nit
NIT Kurukshetra|एनआईटी कुरुक्षेत्र|national institute of technology
NIT Patna|एनआईटी पटना|national institute of technology
NIT Jamshedpur|एनआईटी जमशेदपुर|national institute of technology
NIT Raipur|एनआईटी रायपुर|national institute of technology
NIT Trichy|एनआईटी त्रिची|national institute of technology tiruchirappalli
NIT Warangal|एनआईटी वारंगल|national institute of technology
NIT Surathkal|एनआईटी सुरतकल|national institute of technology karnataka
NIT Rourkela|एनआईटी राउरकेला|national institute of technology
NIT Hamirpur|एनआईटी हमीरपुर|national institute of technology
NIT Jalandhar|एनआईटी जालंधर|national institute of technology
SVNIT Surat|एसवीएनआईटी सूरत|national institute of technology
VNIT Nagpur|वीएनआईटी नागपुर|visvesvaraya national institute of technology
IIIT Allahabad|आईआईआईटी इलाहाबाद|prayagraj
IIIT Hyderabad|आईआईआईटी हैदराबाद|
IIIT Gwalior (ABV-IIITM)|आईआईआईटी ग्वालियर|
Institute of Chartered Accountants of India (ICAI)|भारतीय चार्टर्ड अकाउंटेंट्स संस्थान (आईसीएआई)|ca
Government College|राजकीय महाविद्यालय|sarkari college rajkiya सरकारी कॉलेज
Government Polytechnic|राजकीय पॉलिटेक्निक|sarkari diploma
Government ITI|राजकीय आईटीआई|sarkari
`),
 ...iit.map(([en,hi,find])=>({en:`IIT ${en}`,hi:`आईआईटी ${hi}`,find:`indian institute of technology ${find}`})),
 ...iim.map(([en,hi])=>({en:`IIM ${en}`,hi:`आईआईएम ${hi}`,find:'indian institute of management'})),
 ...aiims.map(([en,hi])=>({en:`AIIMS ${en}`,hi:`एम्स ${hi}`,find:'medical all india institute'}))];

export const gotras=rows(`
Kashyap|कश्यप|kasyap
Bharadwaj|भारद्वाज|bhardwaj
Vashishtha|वशिष्ठ|vasistha vashisth
Gautam|गौतम|gotam
Atri|अत्रि|
Vishwamitra|विश्वामित्र|
Jamadagni|जमदग्नि|
Agastya|अगस्त्य|
Shandilya|शांडिल्य|sandilya
Garg|गर्ग|garga
Parashar|पराशर|parasar
Kaushik|कौशिक|kausik
Vatsa|वत्स|vats
Upmanyu|उपमन्यु|upamanyu
Sankrit|सांकृत|
Katyayan|कात्यायन|
Bhargav|भार्गव|bhrigu
Angiras|अंगिरस|angira
Mudgal|मुद्गल|maudgalya
Kaundinya|कौंडिन्य|
Savarna|सावर्ण|
Dhananjay|धनंजय|
Haritas|हरितस|harit
Krishnatreya|कृष्णात्रेय|
Kapil|कपिल|
Bansal|बंसल|
Goyal|गोयल|goel
Mittal|मित्तल|
Singhal|सिंघल|
Jindal|जिंदल|
Kansal|कंसल|
Tayal|तायल|
Bindal|बिंदल|
Mangal|मंगल|
Airan|ऐरन|
Dharan|धारण|
Kuchhal|कुच्छल|
Madhukul|मधुकुल|
Nangal|नांगल|
Tingal|टिंगल|
`);
