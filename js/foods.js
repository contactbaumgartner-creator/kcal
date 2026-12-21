// Mitgelieferte Grundlebensmittel. Nährwerte je 100 g/ml.
// Es sind gerundete Richtwerte, KEINE geprüften Datenbankwerte. Leeres Feld = unbekannt (nie 0).
// Spalten: id;Name;Gruppe;Art;Allergene;NOVA;kcal;Eiweiß;KH;Zucker;Fett;ges.Fett;Ballast;Salz;Alkohol;Koffein(mg);Ca;Fe;Mg;VitC;B12;Folat;VitD;€/100g;Portionen;Aliasse
// Art: v=vegan y=vegetarisch m=Fleisch s=Schwein f=Fisch · Allergene: G Gluten, M Milch, E Ei, N Nüsse, P Erdnuss, S Soja, F Fisch, C Krebstiere, A Sesam
const RAW = `
ei;Ei;Eier & Milch;y;E;1;137;12;0.7;0.7;9.7;2.8;0;0.36;0;0;50;1.8;12;0;1.9;65;2.9;0.6;Stück=57;eier,spiegelei,spiegeleier,rührei,frühstücksei,gekochtes ei
milch15;Milch 1,5 %;Eier & Milch;y;M;1;47;3.4;4.9;4.9;1.5;1;0;0.1;0;0;120;0.1;12;1;0.4;5;;0.12;Glas=200,Schuss=50;milch,fettarme milch
milch35;Vollmilch 3,5 %;Eier & Milch;y;M;1;65;3.3;4.7;4.7;3.6;2.4;0;0.1;0;0;120;0.1;12;1;0.4;5;0.1;0.13;Glas=200,Schuss=50;vollmilch
hafermilch;Haferdrink;Getränke;v;G;4;44;0.8;6.8;4;1.4;0.2;0.8;0.1;0;0;120;;;;0.38;;;0.15;Glas=200,Schuss=50;hafermilch,haferdrink
sojamilch;Sojadrink natur;Getränke;v;S;4;33;3.3;0.6;0.4;1.8;0.3;0.5;0.08;0;0;120;0.4;15;;0.38;;;0.15;Glas=200,Schuss=50;sojamilch,sojadrink
joghurt;Naturjoghurt 3,5 %;Eier & Milch;y;M;1;65;3.8;4.5;4.5;3.6;2.3;0;0.12;0;0;125;0.1;12;1;0.4;10;;0.25;Becher=150;joghurt,naturjoghurt,jogurt
griechjoghurt;Griechischer Joghurt 10 %;Eier & Milch;y;M;1;125;5;4;4;10;6.5;0;0.1;0;0;110;;11;;;;;0.4;Becher=150;griechischer joghurt
skyr;Skyr natur;Eier & Milch;y;M;1;63;11;4;4;0.2;0.1;0;0.1;0;0;130;0.1;11;0;0.4;11;;0.45;Becher=150,Portion=250;skyr
magerquark;Magerquark;Eier & Milch;y;M;1;67;12;4;4;0.2;0.1;0;0.1;0;0;110;0.1;11;1;0.9;28;;0.4;Portion=250,EL=30;quark,magerquark
huettenkaese;Hüttenkäse;Eier & Milch;y;M;3;98;12.5;2.7;2.7;4.3;2.8;0;0.8;0;0;95;0.1;9;0;1;25;;0.7;Becher=200;körniger frischkäse,hüttenkäse,hüttenkäse
gouda;Gouda;Eier & Milch;y;M;3;356;25;0;0;28;18.5;0;2;0;0;820;0.3;30;0;1.7;20;1;1;Scheibe=30;käse,käsescheibe,schnittkäse
mozzarella;Mozzarella;Eier & Milch;y;M;3;250;18;1.5;1.5;19;13;0;0.5;0;0;500;0.2;20;0;1.5;20;;0.9;Kugel=125;mozzarella
feta;Feta;Eier & Milch;y;M;3;265;16;1;1;22;15;0;2.5;0;0;450;0.4;20;0;1.5;30;;1.2;Portion=50;feta,schafskäse,hirtenkäse
parmesan;Parmesan;Eier & Milch;y;M;3;400;33;0;0;30;19;0;1.6;0;0;1200;0.7;45;0;2;20;;2;EL=10,Portion=20;parmesan
frischkaese;Frischkäse;Eier & Milch;y;M;3;250;6;3;3;24;16;0;0.75;0;0;80;0.1;8;0;0.5;15;;0.7;Portion=30;frischkäse
butter;Butter;Fette & Öle;y;M;2;741;0.7;0.6;0.6;82;54;0;0.02;0;0;13;0;3;0;0.2;1;1.2;0.9;Portion=10,TL=5,EL=12;butter
margarine;Margarine;Fette & Öle;v;;4;630;0.2;0.4;0.2;70;22;0;0.3;0;0;;;;;;;7.5;0.4;Portion=10,TL=5;margarine
sahne;Schlagsahne 30 %;Eier & Milch;y;M;2;290;2.4;3.3;3.3;30;19;0;0.08;0;0;80;0;10;1;0.4;4;;0.5;Schuss=30,EL=15;sahne
olivenoel;Olivenöl;Fette & Öle;v;;2;884;0;0;0;100;14;0;0;0;0;0;0.1;0;0;0;0;0;1.1;EL=10,TL=4;olivenöl,öl,bratöl
rapsoel;Rapsöl;Fette & Öle;v;;2;884;0;0;0;100;7;0;0;0;0;0;0;0;0;0;0;0;0.3;EL=10,TL=4;rapsöl
mayo;Mayonnaise;Fette & Öle;y;E;4;720;1;2;2;79;6;0;1.2;0;0;;;;;;;;0.6;EL=15,Portion=20;mayo,mayonnaise
vollkornbrot;Vollkornbrot;Brot & Getreide;v;G;3;220;7.5;38;2.5;2.2;0.4;8;1.1;0;0;25;2.4;55;0;0;30;0;0.35;Scheibe=50;vollkornbrot,schwarzbrot,vollkornscheibe
mischbrot;Mischbrot;Brot & Getreide;v;G;3;230;7;46;2;1.1;0.2;5;1.2;0;0;20;1.5;28;0;0;25;0;0.35;Scheibe=45;brot,mischbrot,graubrot,bauernbrot
broetchen;Brötchen;Brot & Getreide;v;G;3;275;9;54;2.5;1.6;0.3;3;1.3;0;0;20;1.2;25;0;0;25;0;0.7;Stück=55;brötchen,semmel,weckerl,schrippe,weggli
vkbroetchen;Vollkornbrötchen;Brot & Getreide;v;G;3;245;10;42;2.5;3;0.5;8;1.2;0;0;30;2.5;60;0;0;35;0;0.9;Stück=65;vollkornbrötchen
toast;Toastbrot;Brot & Getreide;v;G;4;265;8.5;48;4;4;0.8;3.5;1.2;0;0;;1.3;25;0;0;;;0.25;Scheibe=25;toast,toastbrot
croissant;Croissant;Süßes & Snacks;y;GME;4;420;7.5;45;7;23;14;2.5;1;0;0;;;;;;;;1.8;Stück=60;croissant,gipfeli,kipferl
breze;Laugenbrezel;Brot & Getreide;v;G;3;285;9;54;2;3.5;0.5;3;2.8;0;0;;;;;;;;1;Stück=85;brezel,breze,laugenbrezel
haferflocken;Haferflocken;Brot & Getreide;v;G;1;370;13.5;59;0.7;7;1.3;10;0.02;0;0;45;4.4;130;0;0;55;0;0.18;Portion=50,EL=10;haferflocken,hafer,porridge,haferbrei
muesli;Früchtemüsli;Brot & Getreide;v;GN;3;355;10;60;20;6;1;9;0.05;0;0;50;3.5;100;;0;;;0.5;Portion=60;müsli,müesli,birchermüesli
granola;Knuspermüsli;Süßes & Snacks;v;GN;4;450;9;62;22;17;4;7;0.3;0;0;;;;;;;;0.6;Portion=50;knuspermüsli,granola,crunchy
cornflakes;Cornflakes;Brot & Getreide;v;G;4;378;7;84;8;0.9;0.2;3;1.1;0;0;;8;;;2.1;;;0.5;Portion=30;cornflakes
nudeln;Nudeln, gekocht;Brot & Getreide;v;G;1;150;5.3;30;0.8;0.8;0.2;1.8;0.01;0;0;8;0.6;18;0;0;7;0;0.08;Portion=250,Teller=300;nudeln,pasta,spaghetti,penne
vknudeln;Vollkornnudeln, gekocht;Brot & Getreide;v;G;1;145;6;26;0.8;1.2;0.2;4.5;0.01;0;0;15;1.4;42;0;0;12;0;0.12;Portion=250;vollkornnudeln
reis;Reis, gekocht;Brot & Getreide;v;;1;130;2.7;28;0.1;0.3;0.1;0.4;0;0;0;5;0.2;10;0;0;3;0;0.08;Portion=180;reis,basmatireis
naturreis;Naturreis, gekocht;Brot & Getreide;v;;1;123;2.7;25.5;0.3;1;0.2;1.6;0;0;0;5;0.5;40;0;0;6;0;0.1;Portion=180;naturreis,vollkornreis
quinoa;Quinoa, gekocht;Brot & Getreide;v;;1;120;4.4;21;0.9;1.9;0.2;2.8;0.01;0;0;17;1.5;64;0;0;42;0;0.3;Portion=180;quinoa
couscous;Couscous, gekocht;Brot & Getreide;v;G;1;112;3.8;23;0.1;0.2;0;1.4;0.01;0;0;8;0.4;8;0;0;15;0;0.12;Portion=180;couscous,bulgur
kartoffeln;Kartoffeln, gekocht;Gemüse & Hülsenfrüchte;v;;1;73;2;15.5;0.8;0.1;0;1.7;0.01;0;0;6;0.4;20;14;0;15;0;0.15;Stück=80,Portion=250;kartoffel,kartoffeln,salzkartoffeln,pellkartoffeln,erdäpfel
pommes;Pommes frites;Süßes & Snacks;v;;3;290;3.5;36;0.5;14;2;3.8;0.6;0;0;15;0.8;30;10;0;;0;1;Portion=150;pommes,pommes frites,fritten
suesskartoffel;Süßkartoffel, gegart;Gemüse & Hülsenfrüchte;v;;1;90;2;18;6.5;0.2;0;3.3;0.09;0;0;38;0.7;27;20;0;6;0;0.3;Stück=200;süßkartoffel
bratkartoffeln;Bratkartoffeln;Gemüse & Hülsenfrüchte;v;;2;140;2.3;18;1;6;0.6;2;0.5;0;0;10;0.6;22;12;0;;0;0.3;Portion=250;bratkartoffeln,rösti
haehnchen;Hähnchenbrust, gebraten;Fleisch & Fisch;m;;1;165;31;0;0;3.6;1;0;0.2;0;0;15;1;29;0;0.3;4;0.1;1.4;Portion=150,Stück=150;hähnchen,hähnchenbrust,huhn,pute,putenbrust,poulet,hendl
rindhack;Rinderhackfleisch, gebraten;Fleisch & Fisch;m;;1;250;26;0;0;16;6.5;0;0.2;0;0;18;2.6;21;0;2.6;9;0.1;1.3;Portion=125;hackfleisch,rinderhack,frikadelle,bulette
steak;Rindersteak, gebraten;Fleisch & Fisch;m;;1;190;29;0;0;8;3.2;0;0.15;0;0;12;2.6;25;0;2.5;8;0.1;3;Portion=200,Stück=200;steak,rindersteak,rindfleisch
schwein;Schweineschnitzel, natur;Fleisch & Fisch;s;;1;165;30;0;0;5;1.7;0;0.2;0;0;8;1;28;0;0.8;4;0.5;1.1;Portion=150;schweinefleisch,schweineschnitzel,kotelett
schnitzel;Schnitzel, paniert;Fertiggerichte & Restaurant;s;GE;3;260;19;15;1;14;2.5;1;1;0;0;20;1.2;25;0;0.7;;;1.5;Stück=180;schnitzel,wiener schnitzel
bratwurst;Bratwurst;Fleisch & Fisch;s;;4;300;14;1;0.5;27;10;0;2;0;0;12;0.9;15;0;0.9;;;0.9;Stück=120;bratwurst,wurst,grillwurst,cervelat
currywurst;Currywurst;Fertiggerichte & Restaurant;s;;4;240;9;11;9;18;6.5;0.6;2;0;0;;;;;;;;1.8;Portion=220;currywurst
salami;Salami;Fleisch & Fisch;s;;4;380;22;1;1;32;12;0;4;0;0;15;1.8;18;0;1.5;;;1.6;Scheibe=8;salami
schinken;Kochschinken;Fleisch & Fisch;s;;4;108;20;1;1;3;1;0;2;0;0;8;0.8;22;0;0.7;;;1.4;Scheibe=20;schinken,kochschinken
aufschnitt;Putenaufschnitt;Fleisch & Fisch;m;;4;105;20;1;1;2;0.7;0;2;0;0;;;;;;;;1.6;Scheibe=15;putenaufschnitt,geflügelaufschnitt
lachs;Lachs, gegart;Fleisch & Fisch;f;F;1;206;22;0;0;13;2.6;0;0.15;0;0;12;0.5;30;3;3;30;12;2.8;Portion=150;lachs
thunfisch;Thunfisch im eigenen Saft;Fleisch & Fisch;f;F;3;110;25;0;0;1;0.3;0;0.9;0;0;12;1.2;28;0;2.5;4;2;1.2;Dose=140;thunfisch
seelachs;Seelachs, gegart;Fleisch & Fisch;f;F;1;95;21;0;0;1;0.2;0;0.25;0;0;18;0.5;35;0;2.5;10;1;1.2;Portion=150;seelachs,kabeljau,dorsch,fisch
fischstaebchen;Fischstäbchen;Fertiggerichte & Restaurant;f;FG;4;210;13;19;0.8;9;0.9;1.2;0.9;0;0;;;;;;;;0.8;Stück=30;fischstäbchen
garnelen;Garnelen, gegart;Fleisch & Fisch;f;C;1;99;21;0.5;0;1;0.3;0;0.9;0;0;70;0.6;38;0;1.4;19;0;2.5;Portion=100;garnelen,shrimps,crevetten
tofu;Tofu natur;Gemüse & Hülsenfrüchte;v;S;3;130;14;1.5;0.5;7.5;1.2;1.5;0.03;0;0;200;2.5;80;0;0;20;0;0.8;Portion=125;tofu
linsen;Linsen, gekocht;Gemüse & Hülsenfrüchte;v;;1;116;9;16;1.8;0.4;0.1;8;0.01;0;0;19;3.3;36;1.5;0;180;0;0.12;Portion=200;linsen
kichererbsen;Kichererbsen, gekocht;Gemüse & Hülsenfrüchte;v;;1;139;7.5;18;2.5;2.5;0.3;7;0.02;0;0;45;2.6;45;1;0;150;0;0.3;Dose=240,Portion=120;kichererbsen
kidneybohnen;Kidneybohnen, gekocht;Gemüse & Hülsenfrüchte;v;;1;115;8;15;1;0.5;0.1;7;0.01;0;0;35;2.4;42;1;0;120;0;0.3;Dose=250,Portion=125;kidneybohnen,bohnen,bohnen rot
hummus;Hummus;Gemüse & Hülsenfrüchte;v;A;4;270;7;12;1;20;2.5;5;1;0;0;45;2;60;0;0;60;0;0.8;Portion=50,EL=20;hummus
erbsen;Erbsen, gekocht;Gemüse & Hülsenfrüchte;v;;1;80;5.5;11;4.5;0.5;0.1;5;0.01;0;0;25;1.5;30;14;0;60;0;0.25;Portion=100;erbsen
tomate;Tomate;Gemüse & Hülsenfrüchte;v;;1;18;0.9;2.6;2.5;0.2;0;1.2;0.01;0;0;10;0.3;11;19;0;22;0;0.35;Stück=100;tomate,tomaten,cherrytomaten,paradeiser
gurke;Salatgurke;Gemüse & Hülsenfrüchte;v;;1;13;0.6;1.8;1.7;0.2;0;0.5;0.01;0;0;16;0.3;12;7;0;15;0;0.2;Stück=400,Portion=100;gurke,salatgurke
paprika;Paprika;Gemüse & Hülsenfrüchte;v;;1;33;1.1;5;4.5;0.4;0.1;2.2;0.01;0;0;9;0.4;12;130;0;45;0;0.5;Stück=150;paprika,peperoni
karotte;Karotte;Gemüse & Hülsenfrüchte;v;;1;39;0.9;6.8;6;0.2;0;2.8;0.15;0;0;33;0.3;12;6;0;19;0;0.13;Stück=80;karotte,karotten,möhre,möhren,rüebli
brokkoli;Brokkoli, gegart;Gemüse & Hülsenfrüchte;v;;1;33;3;3;1.7;0.4;0.1;3;0.03;0;0;50;0.8;20;60;0;90;0;0.35;Portion=200;brokkoli
blumenkohl;Blumenkohl, gegart;Gemüse & Hülsenfrüchte;v;;1;25;2;2.5;2;0.3;0.1;2.5;0.03;0;0;20;0.4;14;45;0;45;0;0.3;Portion=200;blumenkohl,karfiol
spinat;Spinat, gegart;Gemüse & Hülsenfrüchte;v;;1;23;3;0.8;0.5;0.4;0.1;2.4;0.15;0;0;130;3.2;75;10;0;140;0;0.3;Portion=150;spinat
zucchini;Zucchini;Gemüse & Hülsenfrüchte;v;;1;19;1.4;2.2;2;0.3;0.1;1.1;0.01;0;0;20;0.5;18;17;0;25;0;0.3;Stück=200;zucchini,zucchetti
zwiebel;Zwiebel;Gemüse & Hülsenfrüchte;v;;1;32;1.2;5;5;0.2;0;1.7;0.01;0;0;23;0.2;10;7;0;16;0;0.12;Stück=80;zwiebel,zwiebeln
champignons;Champignons;Gemüse & Hülsenfrüchte;v;;1;22;3;0.6;0.3;0.3;0.1;2;0.02;0;0;5;0.7;10;3;0;25;1.5;0.6;Portion=100;champignons,pilze
salat;Blattsalat;Gemüse & Hülsenfrüchte;v;;1;14;1.3;1.2;1;0.2;0;1.4;0.02;0;0;35;0.9;13;10;0;55;0;0.8;Portion=80;salat,blattsalat,grüner salat,kopfsalat,beilagensalat
passata;Passierte Tomaten;Gemüse & Hülsenfrüchte;v;;2;32;1.5;5;4.5;0.3;0;1.5;0.1;0;0;15;0.9;16;10;0;15;0;0.2;Portion=150;tomatensauce,tomatensoße,passata
avocado;Avocado;Obst;v;;1;160;2;1.8;0.7;15;2.1;6.5;0.02;0;0;12;0.6;29;10;0;80;0;1;Stück=150,Hälfte=75;avocado
apfel;Apfel;Obst;v;;1;54;0.3;12;10.5;0.2;0;2;0;0;0;5;0.2;5;8;0;5;0;0.25;Stück=150;apfel,äpfel
banane;Banane;Obst;v;;1;92;1.1;20;17;0.2;0.1;2;0;0;0;7;0.3;30;10;0;15;0;0.18;Stück=120;banane,bananen
orange;Orange;Obst;v;;1;47;1;9;8.5;0.2;0;1.8;0;0;0;42;0.2;12;48;0;30;0;0.25;Stück=160;orange,orangen,mandarine
beeren;Beerenmischung;Obst;v;;1;42;1;7;6.5;0.4;0;4.5;0;0;0;25;0.8;17;35;0;25;0;0.7;Portion=125;beeren,himbeeren,erdbeeren,heidelbeeren,blaubeeren
trauben;Weintrauben;Obst;v;;1;70;0.7;16;16;0.3;0.1;1.5;0;0;0;12;0.4;8;4;0;4;0;0.4;Portion=125;trauben,weintrauben
birne;Birne;Obst;v;;1;55;0.4;12;10;0.2;0;3.2;0;0;0;9;0.2;7;5;0;7;0;0.3;Stück=160;birne,birnen
mandeln;Mandeln;Nüsse & Samen;v;N;1;600;21;6;4.5;51;4;12.5;0.01;0;0;260;3.7;270;0;0;45;0;1.4;Handvoll=25,Portion=25;mandeln,mandel
walnuesse;Walnüsse;Nüsse & Samen;v;N;1;690;15;7;3;65;6.5;6.5;0;0;0;90;2.8;155;1;0;80;0;1.5;Handvoll=25,Portion=25;walnüsse,nüsse,nussmischung,walnuss
erdnuesse;Erdnüsse, gesalzen;Süßes & Snacks;v;P;3;610;25;13;5;50;7;8;1.2;0;0;60;1.9;170;0;0;110;0;0.7;Handvoll=25;erdnüsse
erdnussbutter;Erdnussmus;Nüsse & Samen;v;P;2;620;26;12;5;50;8;7;0.02;0;0;50;1.9;170;0;0;80;0;0.9;EL=20,TL=8;erdnussbutter,erdnussmus
leinsamen;Leinsamen;Nüsse & Samen;v;;1;500;22;3;1.5;37;3.5;27;0.08;0;0;230;8;350;0;0;87;0;0.4;EL=10;leinsamen,chiasamen
honig;Honig;Süßes & Snacks;y;;2;306;0.4;75;75;0;0;0;0.02;0;0;5;1.3;3;2;0;0;0;0.9;TL=10,EL=20;honig
marmelade;Marmelade;Süßes & Snacks;v;;3;250;0.4;60;58;0.1;0;1;0.03;0;0;;;;;0;;0;0.6;TL=10,Portion=20;marmelade,konfitüre
nussnougat;Nuss-Nougat-Creme;Süßes & Snacks;y;NMS;4;540;6;57;56;31;10.5;3.5;0.1;0;0;;;;;;;;0.7;EL=20,Portion=20;nutella,nussnougatcreme,nuss-nougat-creme
zucker;Zucker;Süßes & Snacks;v;;2;400;0;100;100;0;0;0;0;0;0;1;0.1;0;0;0;0;0;0.12;TL=5,Würfel=3;zucker
schokolade;Milchschokolade;Süßes & Snacks;y;MS;4;540;7.5;57;56;31;18.5;2;0.25;0;15;;;;;;;;1;Tafel=100,Riegel=25,Stück=8;schokolade,milchschokolade,schoki
zartbitter;Zartbitterschokolade 70 %;Süßes & Snacks;v;S;4;580;8.5;34;29;43;26;11;0.03;0;70;60;11;170;0;0;;;1.5;Riegel=25,Stück=8;zartbitterschokolade,dunkle schokolade
gummibaerchen;Fruchtgummi;Süßes & Snacks;m;;4;343;6.9;77;46;0.5;0.1;0;0.07;0;0;;;;;;;;0.6;Handvoll=30,Tüte=175;gummibärchen,fruchtgummi
kekse;Butterkekse;Süßes & Snacks;y;GM;4;440;8;74;20;12;7.5;3;0.9;0;0;;;;;;;;0.6;Stück=6;kekse,keks,butterkekse,plätzchen,guetzli
kuchen;Rührkuchen;Süßes & Snacks;y;GME;4;390;5.5;50;28;19;7;1.5;0.6;0;0;;;;;;;;1;Stück=100;kuchen,rührkuchen,muffin,torte
chips;Kartoffelchips;Süßes & Snacks;v;;4;535;6;50;2;34;3;4.5;1.4;0;0;;;;;;;;1.1;Portion=50,Tüte=175,Handvoll=20;chips,kartoffelchips
eis;Speiseeis (Sahne);Süßes & Snacks;y;M;4;205;3.5;24;21;11;7;0.6;0.15;0;0;110;;;;;;;0.6;Kugel=60;eis,eiscreme,glace
proteinriegel;Proteinriegel;Süßes & Snacks;y;MSN;4;370;33;33;4;13;6;8;0.5;0;0;;;;;;;;3.5;Stück=55;proteinriegel,eiweißriegel
whey;Molkenprotein-Pulver;Eier & Milch;y;M;4;385;77;7;6;6;3.5;1;0.5;0;0;;;;;;;;2.8;Portion=30;whey,proteinpulver,proteinshake,eiweißshake
pizza;Pizza Margherita;Fertiggerichte & Restaurant;y;GM;4;250;10;33;4;8.5;4;2;1.3;0;0;170;1;20;4;0.5;25;;2;Stück=330;pizza,pizza margherita
pizzasalami;Pizza Salami;Fertiggerichte & Restaurant;s;GM;4;270;11.5;31;4;11;5;2;1.6;0;0;160;1.1;21;4;0.7;25;;2.2;Stück=350;pizza salami
doener;Döner Kebab;Fertiggerichte & Restaurant;m;GM;4;215;12.5;20;3;9.5;3;1.8;1.2;0;0;;;;;;;;1.9;Stück=350;döner,döner kebab,kebab,dürüm
burger;Cheeseburger;Fertiggerichte & Restaurant;m;GMEA;4;255;14;25;6;11;5;1.5;1.3;0;0;;;;;;;;3;Stück=200;burger,cheeseburger,hamburger
sushi;Sushi-Mix;Fertiggerichte & Restaurant;f;FSGC;3;150;6;26;4;2.5;0.5;1;1;0;0;;;;;;;;4;Stück=30,Portion=250;sushi
lasagne;Lasagne;Fertiggerichte & Restaurant;m;GM;4;145;7.5;12;3;7;3.5;1.2;0.8;0;0;;;;;;;;1;Portion=400;lasagne
curry;Gemüsecurry mit Kokosmilch;Fertiggerichte & Restaurant;v;;3;105;2.5;9;3.5;6.5;4.5;2.2;0.8;0;0;;;;;;;;1.2;Portion=350;curry,gemüsecurry
gemuesesuppe;Gemüsesuppe;Fertiggerichte & Restaurant;v;;3;35;1.3;5;2;1;0.2;1.4;0.8;0;0;;;;;;;;0.5;Teller=300;suppe,gemüsesuppe
ketchup;Ketchup;Soßen & Gewürze;v;;4;105;1.2;24;22;0.1;0;0.8;1.8;0;0;;;;;;;;0.4;EL=15,Portion=20;ketchup
dressing;Joghurt-Dressing;Soßen & Gewürze;y;ME;4;250;1;8;7;24;2;0.2;1.6;0;0;;;;;;;;0.5;EL=15,Portion=30;dressing,salatsoße
pesto;Pesto;Soßen & Gewürze;y;MN;4;450;5;7;3;44;6;2;3;0;0;;;;;;;;1.3;EL=20,Portion=40;pesto
wasser;Wasser;Getränke;v;;1;0;0;0;0;0;0;0;0;0;0;8;0;2;0;0;0;0;0.02;Glas=250,Flasche=500;wasser,mineralwasser,sprudel
kaffee;Kaffee, schwarz;Getränke;v;;1;2;0.1;0.3;0;0;0;0;0;0;40;2;0;5;0;0;0;0;0.1;Tasse=150,Becher=250;kaffee,filterkaffee,americano
espresso;Espresso;Getränke;v;;1;5;0.2;0.8;0;0;0;0;0;0;200;;;;;;;;0.6;Tasse=30;espresso
cappuccino;Cappuccino;Getränke;y;M;1;38;2.2;3.2;3.2;1.8;1.2;0;0.07;0;33;75;;;;;;;1;Tasse=180;cappuccino,milchkaffee
latte;Latte macchiato;Getränke;y;M;1;48;2.7;4;4;2.4;1.6;0;0.08;0;25;95;;;;;;;1;Glas=300;latte macchiato,latte
tee;Tee, ungesüßt;Getränke;v;;1;1;0;0.2;0;0;0;0;0;0;15;1;0;1;0;0;;0;0.03;Tasse=200;tee,schwarztee,grüntee,kräutertee
cola;Cola;Getränke;v;;4;42;0;10.6;10.6;0;0;0;0;0;10;;;;;;;;0.1;Glas=250,Dose=330;cola,limonade,limo,softdrink
colazero;Cola ohne Zucker;Getränke;v;;4;0.3;0;0;0;0;0;0;0.02;0;12;;;;;;;;0.1;Glas=250,Dose=330;cola zero,cola light
osaft;Orangensaft;Getränke;v;;1;44;0.7;9;9;0.2;0;0.4;0;0;0;11;0.2;11;42;0;25;0;0.2;Glas=200;orangensaft,o-saft,saft,apfelsaft
schorle;Apfelschorle;Getränke;v;;2;25;0.1;6;6;0;0;0;0.01;0;0;;;;;;;;0.1;Glas=300;apfelschorle,schorle
energydrink;Energydrink;Getränke;v;;4;45;0;11;11;0;0;0;0.1;0;32;;;;;;;;0.5;Dose=250;energydrink,energy drink
bier;Bier;Getränke;v;G;3;42;0.5;3;0;0;0;0;0.01;4;0;4;0;9;0;0;;0;0.2;Flasche=500,Glas=300;bier,pils,weizenbier,helles
bier0;Bier alkoholfrei;Getränke;v;G;3;25;0.4;5.5;3;0;0;0;0.01;0.3;0;;;;;;;;0.2;Flasche=500,Glas=300;alkoholfreies bier
wein;Wein, trocken;Getränke;v;;3;75;0.1;2;0.5;0;0;0;0.01;9.8;0;8;0.5;10;0;0;1;0;0.7;Glas=200;wein,rotwein,weißwein
sekt;Sekt;Getränke;v;;3;80;0.2;3;2;0;0;0;0.01;9;0;;;;;;;;0.8;Glas=100;sekt,prosecco,champagner
spirituose;Spirituose 40 %;Getränke;v;;3;225;0;0;0;0;0;0;0;32;0;;;;;;;;2;Glas=20;schnaps,wodka,gin,whisky,rum
`;
export const NUTR = ['kcal','p','c','sugar','f','sat','fib','salt','alc','caf','ca','fe','mg','vc','b12','fol','vd'];
export const NUTR_INFO = {
  kcal:{l:'Energie',u:'kcal',d:0}, p:{l:'Eiweiß',u:'g',d:0}, c:{l:'Kohlenhydrate',u:'g',d:0}, sugar:{l:'Zucker',u:'g',d:0},
  f:{l:'Fett',u:'g',d:0}, sat:{l:'Gesättigte Fettsäuren',u:'g',d:0}, fib:{l:'Ballaststoffe',u:'g',d:0}, salt:{l:'Salz',u:'g',d:1},
  alc:{l:'Alkohol',u:'g',d:0}, caf:{l:'Koffein',u:'mg',d:0}, ca:{l:'Kalzium',u:'mg',d:0}, fe:{l:'Eisen',u:'mg',d:1}, mg:{l:'Magnesium',u:'mg',d:0},
  vc:{l:'Vitamin C',u:'mg',d:0}, b12:{l:'Vitamin B12',u:'µg',d:1}, fol:{l:'Folat',u:'µg',d:0}, vd:{l:'Vitamin D',u:'µg',d:1},
};
export const ALLERGENS = {G:'Gluten',M:'Milch',E:'Ei',N:'Nüsse',P:'Erdnuss',S:'Soja',F:'Fisch',C:'Krebstiere',A:'Sesam'};
export const QUALITY = {
  hersteller:'Vom Hersteller bestätigt', packung:'Durch Verpackungsangabe bestätigt', geprueft:'Redaktionell geprüft',
  community:'Von Open-Food-Facts-Nutzern erfasst', richtwert:'Gerundeter Richtwert', eigen:'Eigener Eintrag', ki:'KI-Schätzung', veraltet:'Möglicherweise veraltet',
};
const num = s => s === '' || s == null ? null : +s;
export const BASE_FOODS = RAW.trim().split('\n').map(line => {
  const x = line.split(';'), n = {};
  NUTR.forEach((k, i) => n[k] = num(x[6 + i]));
  return { id:'b_'+x[0], name:x[1], group:x[2], diet:x[3], allergens:x[4], nova:+x[5], n, price:num(x[23]),
    portions:x[24].split(',').map(p => { const [l, g] = p.split('='); return { l, g:+g }; }), aliases:(x[25]||'').split(','),
    liquid:x[2]==='Getränke'||/^milch/.test(x[0]), src:'Mitgelieferte Tabelle', quality:'richtwert', version:1 };
});
// Rezepte: [Lebensmittel-id, Gramm] je Portion
const R = (id,name,slot,min,steps,items) => ({ id:'r_'+id, name, slot, min, steps, servings:1, builtin:true, items:items.map(([f,g])=>({foodId:'b_'+f,g})) });
export const BASE_RECIPES = [
  R('porridge','Porridge mit Beeren und Mandeln','breakfast',10,'Haferflocken mit Milch aufkochen, Beeren und Mandeln darübergeben.',[['haferflocken',60],['milch15',250],['beeren',125],['mandeln',15]]),
  R('skyrbowl','Skyr mit Banane und Haferflocken','breakfast',5,'Alles in einer Schale verrühren.',[['skyr',250],['banane',120],['haferflocken',30],['walnuesse',10]]),
  R('eibrot','Vollkornbrot mit Ei und Tomate','breakfast',10,'Eier kochen, Brot belegen.',[['vollkornbrot',100],['ei',114],['tomate',100],['frischkaese',20]]),
  R('avobrot','Avocadobrot mit Kichererbsen','breakfast',10,'Avocado und Kichererbsen zerdrücken, würzen, aufs Brot geben.',[['vollkornbrot',100],['avocado',75],['kichererbsen',60],['tomate',100]]),
  R('sojaporridge','Haferbrei mit Sojadrink und Erdnussmus','breakfast',10,'Flocken im Sojadrink kochen, Erdnussmus unterrühren, Apfel dazu.',[['haferflocken',60],['sojamilch',250],['erdnussbutter',20],['apfel',150]]),
  R('chickenrice','Hähnchen mit Reis und Brokkoli','main',25,'Hähnchen anbraten, Reis und Brokkoli garen, zusammen anrichten.',[['haehnchen',150],['reis',180],['brokkoli',200],['rapsoel',8]]),
  R('chili','Bohnenchili mit Paprika','main',30,'Zwiebel und Paprika anbraten, Tomaten und Bohnen zugeben, 20 Minuten köcheln.',[['kidneybohnen',180],['passata',200],['paprika',150],['zwiebel',60],['reis',150],['rapsoel',8]]),
  R('linsen','Linseneintopf mit Kartoffeln','main',35,'Gemüse würfeln, mit Linsen in Brühe weich kochen.',[['linsen',220],['kartoffeln',150],['karotte',100],['zwiebel',50],['rapsoel',8]]),
  R('lachskart','Lachs mit Kartoffeln und Spinat','main',25,'Lachs im Ofen garen, Kartoffeln kochen, Spinat dünsten.',[['lachs',140],['kartoffeln',250],['spinat',150],['olivenoel',5]]),
  R('pastatom','Vollkornnudeln mit Tomatensauce und Parmesan','main',20,'Sauce aus Zwiebel und passierten Tomaten kochen, mit Nudeln mischen.',[['vknudeln',280],['passata',200],['zwiebel',40],['parmesan',20],['olivenoel',8]]),
  R('bolognese','Nudeln mit Rinderhack','main',30,'Hack krümelig braten, mit Tomaten schmoren, zu den Nudeln geben.',[['nudeln',250],['rindhack',100],['passata',180],['karotte',60],['zwiebel',40]]),
  R('tofupfanne','Tofu-Gemüsepfanne mit Naturreis','main',25,'Tofu scharf anbraten, Gemüse zugeben, mit Reis servieren.',[['tofu',160],['naturreis',180],['paprika',120],['zucchini',150],['rapsoel',10]]),
  R('kartquark','Kartoffeln mit Kräuterquark','main',25,'Kartoffeln kochen, Quark mit Kräutern und Salz verrühren.',[['kartoffeln',350],['magerquark',250],['gurke',100],['olivenoel',8]]),
  R('quinoabowl','Quinoa-Bowl mit Feta','main',25,'Quinoa kochen, Gemüse schneiden, alles mischen.',[['quinoa',200],['kichererbsen',120],['feta',50],['paprika',100],['gurke',100],['olivenoel',8]]),
  R('omelett','Gemüseomelett mit Brot','main',15,'Champignons und Paprika anbraten, verquirlte Eier darübergeben, stocken lassen.',[['ei',171],['champignons',100],['paprika',100],['vollkornbrot',50],['rapsoel',5]]),
  R('thunsalat','Thunfischsalat mit weißem Brot','main',10,'Zutaten mischen, mit Öl und Essig anmachen.',[['thunfisch',140],['salat',100],['tomate',150],['kidneybohnen',100],['mischbrot',60],['olivenoel',10]]),
  R('couscoussalat','Couscous-Salat mit Hummus','main',15,'Couscous quellen lassen, Gemüse unterheben, mit Hummus servieren.',[['couscous',220],['hummus',60],['tomate',150],['gurke',150],['olivenoel',5]]),
  R('quarkbeeren','Magerquark mit Beeren','snack',5,'Verrühren.',[['magerquark',200],['beeren',100],['honig',10]]),
  R('apfelnuss','Apfel mit Mandeln','snack',1,'Apfel schneiden.',[['apfel',150],['mandeln',20]]),
  R('hummuskarotte','Karotten mit Hummus','snack',5,'Karotten in Stifte schneiden.',[['karotte',160],['hummus',50]]),
  R('huettensnack','Hüttenkäse mit Tomaten','snack',5,'Mischen, würzen.',[['huettenkaese',200],['tomate',100]]),
];
