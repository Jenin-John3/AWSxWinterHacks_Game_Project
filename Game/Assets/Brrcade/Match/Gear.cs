namespace Brrcade
{
    // Text, timing and availability hints for the four authenticated styles.
    // Hit detection and actual stamina deductions live in Akhada.cpp.
    public static class Gear
    {
        public const int Fists=0,Katana=1,Scythe=2,Spear=3;
        public static readonly string[] Names={"FISTS","KATANA","SCYTHE","SPEAR"};
        public static readonly string[] Icons={"Punch","Katana","Scythe","Spear"};
        public static readonly string[] Quick={"PUNCH","SLASH","HOOK","JAB"};
        public static readonly string[] Heavy={"KICK","CLEAVE","SWEEP","THRUST"};
        public static readonly string[] Benefit={"Quick punches and a knockdown kick.","Fastest strikes. Great for combos.","Wide swings with a heavy hit.","Longest reach. Keep your distance."};
        public static readonly string[] Tradeoff={"Move in close to land a punch.","Short reach. Close the gap first.","Slow recovery. Miss and you're open.","Less damage at close range."};
        static readonly int[,] Cost={{11,19},{13,20},{15,25},{14,23}};
        static readonly int[,] Contact={{8,15},{7,15},{11,19},{10,18}};
        public static int Windup(int gear,bool heavy)=>Contact[gear,heavy?1:0];
        public static int Energy(int gear,int action)=>action<=2?Cost[gear,action-1]:action==3?14:28;
    }
}
